/**
 * Outbox - KATALOG.md §6.9 (outbox), §13.6 rule 9 ("write the event with the change"), §7.2 `events`.
 *
 * Any state change other modules care about writes an `events` row IN THE SAME TRANSACTION as the
 * change (`emitEvent(tx, ...)`). Business code never publishes to a queue directly. The relay
 * (WP-02, apps/worker/handlers/outbox-relay.ts) publishes unpublished rows with jobId = event id.
 *
 * Event types are exactly the naming-contract list (§0.9); adding one is a migration + decision-log entry.
 */
import type { Tx } from './db.js';
import { toJsonb } from './db.js';
import type { JsonValue, OutboxEventType } from './db-types.js';
import { OUTBOX_EVENT_TYPES } from './db-types.js';
import { newId } from './ids.js';

export { OUTBOX_EVENT_TYPES, type OutboxEventType };

export type AggregateType = 'order' | 'payment' | 'product' | 'variant' | 'shop';

export interface OutboxEventInput<P extends JsonValue = JsonValue> {
  type: OutboxEventType;
  /** NULL only for platform-level events (§7.1: events.shop_id is nullable). */
  shopId: string | null;
  aggregateType: AggregateType;
  aggregateId: string;
  payload: P;
}

/** What the relay enqueues and consumers receive. Versioned (§13.8). */
export interface OutboxEnvelope<P extends JsonValue = JsonValue> {
  v: 1;
  /** events.id - monotonic, for ordering. */
  seq: number;
  /** events.event_id - UUIDv7, the idempotency key for consumers: (event_id, consumer). */
  eventId: string;
  type: OutboxEventType;
  shopId: string | null;
  aggregateType: string;
  aggregateId: string;
  payload: P;
  createdAt: string;
}

/** A consumer must be idempotent per (eventId, consumer name) (§6.9). */
export interface OutboxConsumer {
  readonly name: string;
  readonly types: readonly OutboxEventType[];
  handle(evt: OutboxEnvelope): Promise<void>;
}

export const isOutboxEventType = (t: string): t is OutboxEventType => (OUTBOX_EVENT_TYPES as readonly string[]).includes(t);

/** Write an outbox row inside the caller's transaction. Must be given a Transaction, never the root db. */
export async function emitEvent(tx: Tx, e: OutboxEventInput): Promise<{ seq: number; eventId: string }> {
  if (!isOutboxEventType(e.type)) throw new Error(`unknown outbox event type "${e.type}" (naming contract §0.9)`);
  const eventId = newId();
  const row = await tx
    .insertInto('events')
    .values({
      event_id: eventId,
      shop_id: e.shopId,
      type: e.type,
      aggregate_type: e.aggregateType,
      aggregate_id: e.aggregateId,
      payload: toJsonb(e.payload),
    })
    .returning(['id'])
    .executeTakeFirstOrThrow();
  return { seq: row.id, eventId };
}
