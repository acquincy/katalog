/**
 * Queue `outbox-relay` (KATALOG.md §6.9 "Outbox", §13.2 "queue outbox-relay -> events table -> fan-out",
 * §13.6 rule 9). Wiring only: the publisher (`relayOutboxOnce`, run every second by the scheduler, see
 * sweepers.ts) enqueues each unpublished `events` row here with jobId = evt-<id>; this handler fans the
 * event out to every registered OutboxConsumer, at most once per (event_id, consumer). Retries forever
 * (RETRY_POLICIES), lag > 60 s alerts from the publisher. Owner: WP-02.
 */
import { QUEUES, createConsumerLedgerFromUrl, createOutboxDispatcher, outboxConsumers, type ConsumerLedger, type OutboxEnvelope } from '@katalog/platform';
import type { RegisterHandler, WorkerDeps } from '../deps.js';

/** `ledger` may be injected (tests); otherwise memory:// -> in-memory, redis:// -> Redis SET NX (§6.9). */
export function registerOutboxRelayWith(deps: WorkerDeps, ledger?: ConsumerLedger): void {
  const dispatcher = createOutboxDispatcher({
    db: deps.db,
    logger: deps.logger,
    ledger: ledger ?? createConsumerLedgerFromUrl(deps.config.REDIS_URL, deps.clock),
    consumers: outboxConsumers,
  });
  deps.queues.process<OutboxEnvelope>(QUEUES.outboxRelay, dispatcher, { concurrency: 1 });
}

export const registerOutboxRelay: RegisterHandler = (deps) => registerOutboxRelayWith(deps);
