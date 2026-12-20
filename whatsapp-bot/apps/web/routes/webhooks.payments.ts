/**
 * POST /webhooks/paystack - KATALOG.md §9.6 (verification), §6.8.4, §13.2, §13.6 rule 4.
 * Wiring only (§13.3 rule 5): signature check, persistence and enqueueing live in @katalog/payments.
 *
 * verify HMAC-SHA512 over the RAW body (legacy + v2) -> 401 on failure, nothing stored, source IP logged
 * -> INSERT payments(pending) ON CONFLICT DO NOTHING -> enqueue `payments` verify job -> 200 (well under 1 s).
 * DB/queue failure -> 503 so Paystack retries. Never calls Paystack or runs business logic in the request.
 */
import type { FastifyPluginAsync } from 'fastify';
import { ensurePaymentProviders, flattenHeaders, getProvider, ingestProviderWebhook, WebhookSignatureError } from '@katalog/payments';
import type { RoutePluginOptions } from '../app.js';

const webhooksPayments: FastifyPluginAsync<RoutePluginOptions> = async (app, { deps }) => {
  const { config, db, queues, logger, clock } = deps;
  ensurePaymentProviders({ config, logger, clock });

  app.post('/webhooks/paystack', async (req, reply) => {
    const raw = req.rawBody;
    if (!raw || raw.length === 0) {
      logger.warn({ evt: 'payments.webhook.bad_signature', provider: 'paystack', ip: req.ip, reason: 'no_raw_body' });
      return reply.code(401).send();
    }
    try {
      const r = await ingestProviderWebhook({ db, queues, logger }, getProvider('paystack'), raw, flattenHeaders(req.headers), req.ip);
      logger.debug({ evt: 'payments.webhook.ingested', provider: 'paystack', ...r });
      return reply.code(200).send();
    } catch (err) {
      if (err instanceof WebhookSignatureError) {
        // §9.6 gate 1: 401, log with source IP (metric payments_webhook_bad_signature_total; alert > 0 in 5 min).
        logger.warn({ evt: 'payments.webhook.bad_signature', provider: 'paystack', ip: req.ip, bytes: raw.length });
        return reply.code(401).send();
      }
      logger.error({ evt: 'payments.webhook.ingest_failed', provider: 'paystack', err });
      return reply.code(503).send();
    }
  });
};

export default webhooksPayments;
