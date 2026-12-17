/**
 * Queue `outbound-<phone_number_id>` (KATALOG.md §6.6, §13.2): rate-limited sender -> Transport.
 * One queue per sending number (70/s, 18/s coexistence). Only modules/notify calls /messages (§13.3 rule 3).
 *
 * Wiring only (§13.3 rule 5): builds the process-wide notifier (transport from WA_TRANSPORT, token buckets
 * from REDIS_URL), registers it as `notify.send()`'s implementation, and hands each job to it.
 */
import { createRateLimiterFromUrl, outboundQueueName, type RateLimiter } from '@katalog/platform';
import { createNotifier, createTransport, setNotifier, type KatalogNotifier, type OutboundJob, type Transport } from '@katalog/notify';
import type { RegisterHandler, WorkerDeps } from '../deps.js';

export type { OutboundJob } from '@katalog/notify';

export interface OutboundWiringOverrides {
  transport?: Transport;
  limiter?: RateLimiter;
}

/** Build the notifier for this process (exported for tools/tests that need the same wiring). */
export function buildNotifier(deps: WorkerDeps, overrides: OutboundWiringOverrides = {}): KatalogNotifier {
  const { config, db, queues, logger, clock } = deps;
  return createNotifier({
    config,
    db,
    queues,
    logger,
    clock,
    transport: overrides.transport ?? createTransport(config),
    limiter: overrides.limiter ?? createRateLimiterFromUrl(config.REDIS_URL, clock),
  });
}

export function registerOutboundWith(deps: WorkerDeps, notifier: KatalogNotifier): void {
  setNotifier(notifier);
  deps.queues.process<OutboundJob>(
    outboundQueueName(deps.config.WA_PHONE_NUMBER_ID),
    async (job) => {
      await notifier.processOutboundJob(job.data, { attemptsMade: job.attemptsMade });
    },
    { concurrency: 4 },
  );
}

export const registerOutbound: RegisterHandler = (deps) => registerOutboundWith(deps, buildNotifier(deps));
