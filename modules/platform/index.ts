/**
 * modules/platform - public API (KATALOG.md §6.5: db (Kysely), tx helper, outbox, queue factory, config,
 * logger, ids (uuidv7), money (kobo)). Other modules import ONLY from here (§13.3 rule 1).
 */
export * from './config.js';
export * from './logger.js';
export * from './db.js';
export * from './db-types.js';
export * from './migrate.js';
export * from './ids.js';
export * from './money.js';
export * from './clock.js';
export * from './queue.js';
export { BullMqQueueSystem, checkRedisPolicy, encodeJobId, type BullMqQueueSystemOptions } from './queue-bullmq.js';
export * from './lock.js';
export * from './ratelimit.js';
export {
  emitEvent,
  isOutboxEventType,
  type AggregateType,
  type OutboxConsumer,
  type OutboxEnvelope,
  type OutboxEventInput,
} from './outbox.js';
// WP-02: outbox relay (publisher) + consumer fan-out (§6.9).
export {
  InMemoryConsumerLedger,
  OUTBOX_BATCH_SIZE,
  OUTBOX_LAG_ALERT_MS,
  OUTBOX_LEDGER_TTL_MS,
  OutboxConsumerError,
  OutboxOrderingDeferred,
  RedisConsumerLedger,
  clearOutboxConsumers,
  createConsumerLedgerFromUrl,
  createOutboxDispatcher,
  outboxConsumers,
  outboxJobId,
  outboxLedgerKey,
  registerOutboxConsumer,
  relayOutboxOnce,
  type ConsumerLedger,
  type DispatcherDeps,
  type RelayDeps,
  type RelayOptions,
  type RelayResult,
} from './outbox-relay.js';
export * from './flags.js';
export * from './errors.js';
export * from './runtime.js';
