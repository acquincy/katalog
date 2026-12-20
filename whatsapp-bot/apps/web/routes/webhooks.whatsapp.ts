/**
 * GET/POST /webhooks/whatsapp - KATALOG.md §6.4 (Webhook Ingress), §13.2, §13.6 rule 4, §6.9, §5.1 F30.
 * Wiring only (§13.3 rule 5): parsing, persistence and enqueueing live in @katalog/wa.
 *
 * GET  - Meta's verify-token handshake: hub.mode=subscribe + hub.verify_token matches -> echo hub.challenge.
 * POST - verify X-Hub-Signature-256 over the RAW body (timing-safe) -> 401 on failure, nothing stored;
 *        then ingestWebhook (parse, insert ON CONFLICT DO NOTHING, enqueue new rows only) -> 200.
 *        DB or status-queue failure -> 503 so Meta retries (for up to 7 days, F30).
 * Latency target p99 < 150 ms (§13.2, §13.7.5; §6.4 says 100 ms - GATE: IDEA-WP-02-7).
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import { ingestWebhook, verifySignature } from '@katalog/wa';
import type { RoutePluginOptions } from '../app.js';

/** F30: Meta webhook payloads are up to 3 MB; the app-wide limit is 1 MiB. */
const WA_WEBHOOK_BODY_LIMIT = 4 * 1024 * 1024;

/** Constant-time string compare (hash first so lengths never leak). */
const safeEqual = (a: string, b: string): boolean =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

const webhooksWhatsapp: FastifyPluginAsync<RoutePluginOptions> = async (app, { deps }) => {
  const { config, db, queues, logger } = deps;

  app.get(
    '/webhooks/whatsapp',
    // The query string carries the verify token: keep the per-request access log off this route.
    { logLevel: 'warn' },
    async (req, reply) => {
      const q = (req.query ?? {}) as Record<string, unknown>;
      const mode = q['hub.mode'];
      const token = q['hub.verify_token'];
      const challenge = q['hub.challenge'];
      if (mode === 'subscribe' && typeof token === 'string' && typeof challenge === 'string' && safeEqual(token, config.WA_VERIFY_TOKEN)) {
        logger.info({ evt: 'wa.webhook.verified' });
        return reply.code(200).type('text/plain').send(challenge);
      }
      logger.warn({ evt: 'wa.webhook.verify_failed', mode: typeof mode === 'string' ? mode : null });
      return reply.code(403).send();
    },
  );

  app.post('/webhooks/whatsapp', { bodyLimit: WA_WEBHOOK_BODY_LIMIT }, async (req, reply) => {
    const raw = req.rawBody;
    if (!raw || !verifySignature(raw, req.headers['x-hub-signature-256'], config.WA_APP_SECRET)) {
      // Never log the body, the header value or any phone (§10.8, §13.6 rule 13).
      logger.warn({ evt: 'wa.sig_invalid', bytes: raw?.length ?? 0 });
      return reply.code(401).send();
    }
    try {
      const r = await ingestWebhook({ db, queues, logger }, req.body, raw);
      logger.debug({ evt: 'wa.webhook.ingested', ...r });
      return reply.code(200).send();
    } catch (err) {
      logger.error({ evt: 'wa.webhook.ingest_failed', err });
      return reply.code(503).send();
    }
  });
};

export default webhooksWhatsapp;
