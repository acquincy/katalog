/**
 * apps/web - Fastify process (KATALOG.md §13.2): webhooks, Flow endpoint, /s/ redirects, admin API.
 * Wiring only (§13.3 rule 5): business rules live in modules/*.
 *
 * `buildApp(deps)` is the factory tests use with a PGlite db and an in-memory queue.
 */
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import { pingDb, type Clock, type Config, type Db, type Logger, type QueueSystem } from '@katalog/platform';
import webhooksWhatsapp from './routes/webhooks.whatsapp.js';
import webhooksPayments from './routes/webhooks.payments.js';
import flowsDataExchange from './routes/flows.data-exchange.js';
import statusRedirect from './routes/status-redirect.js';

export interface AppDeps {
  config: Config;
  db: Db;
  queues: QueueSystem;
  logger: Logger;
  clock: Clock;
}

declare module 'fastify' {
  interface FastifyRequest {
    /** Exact bytes received - needed for HMAC verification of Meta and Paystack webhooks (§13.6 rule 4). */
    rawBody?: Buffer;
  }
}

/** Route plugins receive the deps as plugin options. */
export type RoutePluginOptions = { deps: AppDeps };

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    loggerInstance: deps.logger as FastifyBaseLogger,
    bodyLimit: 1024 * 1024, // Meta webhook batches are small; 1 MiB is generous
    trustProxy: true, // PaaS load balancer; needed for Paystack source-IP allowlist (§9.6)
  });

  // Keep the raw body for every JSON request; parse leniently so the route can verify the signature
  // BEFORE deciding what to do with a malformed body (unknown shapes are stored, not rejected).
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (req, body, done) => {
    const raw = body as Buffer;
    req.rawBody = raw;
    if (raw.length === 0) return done(null, undefined);
    try {
      done(null, JSON.parse(raw.toString('utf8')));
    } catch {
      done(null, undefined);
    }
  });

  app.get('/healthz', async (_req, reply) => {
    const dbOk = await pingDb(deps.db);
    return reply.code(dbOk ? 200 : 503).send({ status: dbOk ? 'ok' : 'degraded', db: dbOk, env: deps.config.APP_ENV });
  });

  const opts: RoutePluginOptions = { deps };
  await app.register(webhooksWhatsapp, opts);
  await app.register(webhooksPayments, opts);
  await app.register(flowsDataExchange, opts);
  await app.register(statusRedirect, opts);

  return app;
}
