/**
 * Outbox relay + consumer fan-out - KATALOG.md §6.9 "Outbox", §13.2 (queue outbox-relay -> events table ->
 * fan-out), §13.6 rule 9, §12 (alert if lag > 60 s). Owner: WP-02.
 *
 * Two halves:
 *
 *  1. `relayOutboxOnce` (the publisher, run every second by the scheduler): in ONE transaction
 *       SELECT ... FROM events WHERE published_at IS NULL ORDER BY id LIMIT 500 FOR UPDATE SKIP LOCKED
 *       -> enqueue each on `outbox-relay` with jobId = `evt-<events.id>` (idempotent), in id order
 *       -> UPDATE events SET published_at = now()  -> COMMIT.
 *     A crash between enqueue and commit leaves the rows unpublished; the next run enqueues them again with
 *     the same jobId (dropped by the queue while the job is known) - at-least-once.
 *
 *  2. `createOutboxDispatcher` (the `outbox-relay` queue handler in the worker): runs every registered
 *     OutboxConsumer whose `types` include the event, each at most once per (event_id, consumer) as
 *     recorded in a ConsumerLedger (Redis SET NX, 7-day TTL - §6.9). Consumers must still be idempotent
 *     (exactly-once effects rely on the domain compare-and-set, §6.9).
 *
 * Ordering: the publisher enqueues in `events.id` order. Per aggregate, the dispatcher additionally refuses
 * to run consumer C on event N while C has not finished the previous event of the same aggregate that it
 * subscribes to (the job retries with backoff), so a retried `order.created` is never overtaken by
 * `order.confirmed`. The guard gives up after `orderGuardSeconds` (default 300) so a lost ledger cannot
 * stall an aggregate forever; that case is logged. GATE: IDEA-WP-02-6
 */
import { sql } from 'kysely';
import type { Clock } from './clock.js';
import { systemClock } from './clock.js';
import type { Db } from './db.js';
import type { JsonValue } from './db-types.js';
import type { Logger } from './logger.js';
import type { OutboxConsumer, OutboxEnvelope } from './outbox.js';
import { isOutboxEventType } from './outbox.js';
import { QUEUES, type Job, type JobHandler, type QueueSystem } from './queue.js';

export const OUTBOX_BATCH_SIZE = 500;
export const OUTBOX_LAG_ALERT_MS = 60_000;
/** (event_id, consumer) ledger TTL (§6.9: "a Redis SETNX that expires after 7 days"). */
export const OUTBOX_LEDGER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const outboxJobId = (seq: number): string => `evt-${seq}`;
export const outboxLedgerKey = (eventId: string, consumer: string): string => `outbox:${eventId}:${consumer}`;

// ---------------------------------------------------------------------------------------------
// Consumer registry
// ---------------------------------------------------------------------------------------------

const registry: OutboxConsumer[] = [];

/** Register a consumer at process start (modules call this from their wiring). Names must be unique. */
export function registerOutboxConsumer(c: OutboxConsumer): void {
  if (registry.some((r) => r.name === c.name)) throw new Error(`outbox consumer "${c.name}" is already registered`);
  for (const t of c.types) if (!isOutboxEventType(t)) throw new Error(`consumer "${c.name}": unknown event type "${t}" (§0.9)`);
  registry.push(c);
}
export const outboxConsumers = (): readonly OutboxConsumer[] => registry;
/** Tests only. */
export function clearOutboxConsumers(): void {
  registry.length = 0;
}

// ---------------------------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------------------------

/** Records which (event, consumer) pairs completed. */
export interface ConsumerLedger {
  isDone(key: string): Promise<boolean>;
  markDone(key: string, ttlMs: number): Promise<void>;
  close?(): Promise<void>;
}

export class InMemoryConsumerLedger implements ConsumerLedger {
  readonly #done = new Map<string, number>();
  constructor(private readonly clock: Clock = systemClock) {}
  async isDone(key: string): Promise<boolean> {
    const exp = this.#done.get(key);
    if (exp === undefined) return false;
    if (exp <= this.clock.now().getTime()) {
      this.#done.delete(key);
      return false;
    }
    return true;
  }
  async markDone(key: string, ttlMs: number): Promise<void> {
    if (!(await this.isDone(key))) this.#done.set(key, this.clock.now().getTime() + ttlMs);
  }
  /** Tests: simulate Redis data loss. */
  clear(): void {
    this.#done.clear();
  }
}

/** Redis-backed ledger: `SET key 1 PX ttl NX` (§6.9). Connects lazily. */
export class RedisConsumerLedger implements ConsumerLedger {
  #client: Promise<import('ioredis').Redis> | undefined;
  constructor(private readonly redisUrl: string) {}
  #redis(): Promise<import('ioredis').Redis> {
    this.#client ??= import('ioredis').then(({ Redis }) => new Redis(this.redisUrl, { lazyConnect: false, maxRetriesPerRequest: 3 }));
    return this.#client;
  }
  async isDone(key: string): Promise<boolean> {
    return (await (await this.#redis()).exists(key)) === 1;
  }
  async markDone(key: string, ttlMs: number): Promise<void> {
    await (await this.#redis()).set(key, '1', 'PX', ttlMs, 'NX');
  }
  async close(): Promise<void> {
    if (this.#client) await (await this.#client).quit();
  }
}

/** redis:// -> RedisConsumerLedger; memory:// -> in-memory (single-process dev, tests). */
export function createConsumerLedgerFromUrl(url: string, clock: Clock = systemClock): ConsumerLedger {
  return url.startsWith('memory://') ? new InMemoryConsumerLedger(clock) : new RedisConsumerLedger(url);
}

// ---------------------------------------------------------------------------------------------
// Publisher
// ---------------------------------------------------------------------------------------------

export interface RelayDeps {
  db: Db;
  queues: QueueSystem;
  logger: Logger;
}

export interface RelayOptions {
  batchSize?: number;
  lagAlertMs?: number;
  /** Test hook: runs after every job was enqueued and before published_at is set (crash injection). */
  beforeMarkPublished?: (seqs: number[]) => Promise<void>;
}

export interface RelayResult {
  published: number;
  /** Age of the oldest still-unpublished event after this run (null if none). */
  lagMs: number | null;
}

/** Publish one batch of unpublished events. Throws (after recording an attempt) if enqueueing fails. */
export async function relayOutboxOnce(deps: RelayDeps, opts: RelayOptions = {}): Promise<RelayResult> {
  const { db, queues, logger } = deps;
  const limit = opts.batchSize ?? OUTBOX_BATCH_SIZE;
  let current: number | undefined;
  let published: number;
  try {
    published = await db.transaction().execute(async (tx) => {
      const rows = await tx
        .selectFrom('events')
        .select(['id', 'event_id', 'shop_id', 'type', 'aggregate_type', 'aggregate_id', 'payload', 'created_at'])
        .where('published_at', 'is', null)
        .orderBy('id')
        .limit(limit)
        .forUpdate()
        .skipLocked()
        .execute();
      if (rows.length === 0) return 0;
      for (const r of rows) {
        current = r.id;
        const env: OutboxEnvelope = {
          v: 1,
          seq: r.id,
          eventId: r.event_id,
          type: r.type,
          shopId: r.shop_id,
          aggregateType: r.aggregate_type,
          aggregateId: r.aggregate_id,
          payload: r.payload as JsonValue,
          createdAt: new Date(r.created_at as unknown as Date | string).toISOString(),
        };
        await queues.add(QUEUES.outboxRelay, r.type, env, { jobId: outboxJobId(r.id) });
      }
      current = undefined;
      const seqs = rows.map((r) => r.id);
      await opts.beforeMarkPublished?.(seqs);
      await tx.updateTable('events').set({ published_at: sql`now()` }).where('id', 'in', seqs).execute();
      return rows.length;
    });
  } catch (err) {
    if (current !== undefined) {
      const failed = current;
      await db
        .updateTable('events')
        .set((eb) => ({ attempts: eb('attempts', '+', 1) }))
        .where('id', '=', failed)
        .execute()
        .catch(() => undefined);
    }
    logger.error({ evt: 'outbox.relay.failed', failedSeq: current, err });
    throw err;
  }

  const lag = await sql<{ lag_ms: number | string | null }>`
    SELECT (extract(epoch FROM now() - min(created_at)) * 1000)::bigint AS lag_ms FROM events WHERE published_at IS NULL`.execute(db);
  const raw = lag.rows[0]?.lag_ms;
  const lagMs = raw === null || raw === undefined ? null : Number(raw);
  if (lagMs !== null && lagMs > (opts.lagAlertMs ?? OUTBOX_LAG_ALERT_MS)) logger.error({ evt: 'outbox.lag', lagMs, alert: true });
  if (published > 0) logger.debug({ evt: 'outbox.relay.published', count: published });
  return { published, lagMs };
}

// ---------------------------------------------------------------------------------------------
// Dispatcher (fan-out)
// ---------------------------------------------------------------------------------------------

export class OutboxOrderingDeferred extends Error {
  constructor(
    readonly consumer: string,
    readonly waitingFor: number,
  ) {
    super(`consumer "${consumer}" waits for earlier event seq ${waitingFor} of the same aggregate`);
    this.name = 'OutboxOrderingDeferred';
  }
}

export class OutboxConsumerError extends Error {
  constructor(readonly failures: Array<{ consumer: string; error: unknown }>) {
    super(`outbox consumer(s) failed: ${failures.map((f) => f.consumer).join(', ')}`);
    this.name = 'OutboxConsumerError';
  }
}

export interface DispatcherDeps {
  db: Db;
  logger: Logger;
  ledger: ConsumerLedger;
  /** Read at each job so consumers registered after start are seen. */
  consumers: () => readonly OutboxConsumer[];
  orderGuardSeconds?: number;
}

const isEnvelope = (d: unknown): d is OutboxEnvelope =>
  typeof d === 'object' && d !== null && (d as OutboxEnvelope).v === 1 && typeof (d as OutboxEnvelope).eventId === 'string' && typeof (d as OutboxEnvelope).seq === 'number';

/** The `outbox-relay` queue handler. */
export function createOutboxDispatcher(deps: DispatcherDeps): JobHandler<OutboxEnvelope> {
  const guardSecs = deps.orderGuardSeconds ?? 300;
  return async (job: Job<OutboxEnvelope>) => {
    const evt = job.data;
    if (!isEnvelope(evt)) throw new Error(`outbox job ${job.id}: not a v1 OutboxEnvelope`);
    const failures: Array<{ consumer: string; error: unknown }> = [];
    for (const c of deps.consumers()) {
      if (!c.types.includes(evt.type)) continue;
      const key = outboxLedgerKey(evt.eventId, c.name);
      if (await deps.ledger.isDone(key)) continue;
      try {
        await guardOrder(deps, c, evt, guardSecs);
        await c.handle(evt);
        await deps.ledger.markDone(key, OUTBOX_LEDGER_TTL_MS);
      } catch (error) {
        failures.push({ consumer: c.name, error });
        if (error instanceof OutboxOrderingDeferred) {
          deps.logger.info({ evt: 'outbox.consumer.deferred', consumer: c.name, seq: evt.seq, waitingFor: error.waitingFor });
        } else {
          deps.logger.error({ evt: 'outbox.consumer.failed', consumer: c.name, seq: evt.seq, type: evt.type, attempt: job.attemptsMade + 1, err: error });
        }
      }
    }
    if (failures.length === 1) throw failures[0]!.error;
    if (failures.length > 1) throw new OutboxConsumerError(failures);
  };
}

async function guardOrder(deps: DispatcherDeps, c: OutboxConsumer, evt: OutboxEnvelope, guardSecs: number): Promise<void> {
  const prev = await deps.db
    .selectFrom('events')
    .select(['id', 'event_id', sql<boolean>`(published_at IS NOT NULL AND published_at < now() - make_interval(secs => ${guardSecs}::int))`.as('guard_expired')])
    .where('aggregate_type', '=', evt.aggregateType)
    .where('aggregate_id', '=', evt.aggregateId)
    .where('id', '<', evt.seq)
    .where('type', 'in', [...c.types])
    .orderBy('id', 'desc')
    .limit(1)
    .executeTakeFirst();
  if (!prev) return;
  if (await deps.ledger.isDone(outboxLedgerKey(prev.event_id, c.name))) return;
  if (prev.guard_expired) {
    deps.logger.warn({ evt: 'outbox.order_guard.expired', consumer: c.name, seq: evt.seq, previous: prev.id });
    return;
  }
  throw new OutboxOrderingDeferred(c.name, prev.id);
}
