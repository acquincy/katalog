/**
 * Webhook ingress core - KATALOG.md §6.4 (Webhook Ingress), §6.8.1 steps 2-5, §6.9 (inbound idempotency),
 * §13.6 rules 3, 4, 13.
 *
 * The request path does exactly four things: verify the signature (route), parse the envelope, insert raw
 * rows, enqueue. No Graph API, LLM, image or business work happens here (§13.6 rule 4):
 *
 *   1. one INSERT for every message and every parked item, `ON CONFLICT (wa_message_id) DO NOTHING`;
 *   2. enqueue `inbound` only for rows this call actually inserted, with jobId = wa_message_id (§6.9:
 *      "a duplicate webhook is dropped twice over");
 *   3. enqueue each status on `wa-status` with jobId = <wamid>:<status> (§13.6 rule 3 key);
 *   4. return. DB down -> throws (the route answers 503 so Meta retries for up to 7 days, §6.4).
 *
 * If the inbound enqueue fails after the insert, the row is safe in Postgres with status 'received' and the
 * `requeue-unprocessed` sweeper re-enqueues it (§6.4 "Postgres holds the truth"), so we still answer 200.
 * Statuses are not persisted here, so a failed status enqueue throws and the route answers 503.
 */
import { createHash, randomBytes } from 'node:crypto';
import { sql, type Insertable } from 'kysely';
import { QUEUES, toJsonb, type Db, type InboundMessagesTable, type Logger, type QueueSystem } from '@katalog/platform';
import type { NormalizedInboundMessage, UnparsedItem, WaDeliveryStatus, WaStatusUpdate } from './contract.js';
import { INGRESS_NOTE_KEY, parseWebhook } from './parse.js';

/** Job payload on the `inbound` queue. `id` = inbound_messages.id (§13.6 rule 4 example). */
export interface InboundJobData {
  id: string;
  waMessageId: string;
  /** §13.6 rule 13: carried through jobs into outbound_messages.trace_id. */
  traceId: string;
}

/** Job payload on the `wa-status` queue (JSON-safe: timestamp is ISO-8601). */
export interface StatusJobData {
  waMessageId: string;
  phoneNumberId: string;
  recipientWaId: string | null;
  recipientBsuid: string | null;
  status: WaDeliveryStatus;
  timestamp: string;
  pricing?: { billable?: boolean; category?: string; pricingModel?: string };
  errors?: Array<{ code: number; title?: string; message?: string }>;
}

export const inboundJobId = (waMessageId: string): string => waMessageId;
/** Idempotency key for an inbound status update: (wa_message_id, status) (§13.6 rule 3). */
export const statusJobId = (s: Pick<WaStatusUpdate, 'waMessageId' | 'status'>): string => `${s.waMessageId}:${s.status}`;

export const toStatusJob = (s: WaStatusUpdate): StatusJobData => ({
  waMessageId: s.waMessageId,
  phoneNumberId: s.phoneNumberId,
  recipientWaId: s.recipientWaId,
  recipientBsuid: s.recipientBsuid ?? null,
  status: s.status,
  timestamp: s.timestamp.toISOString(),
  ...(s.pricing ? { pricing: s.pricing } : {}),
  ...(s.errors ? { errors: s.errors } : {}),
});

export const fromStatusJob = (j: StatusJobData): WaStatusUpdate => ({
  waMessageId: j.waMessageId,
  phoneNumberId: j.phoneNumberId,
  recipientWaId: j.recipientWaId,
  recipientBsuid: j.recipientBsuid,
  status: j.status,
  timestamp: new Date(j.timestamp),
  ...(j.pricing ? { pricing: j.pricing } : {}),
  ...(j.errors ? { errors: j.errors } : {}),
});

export const newTraceId = (): string => randomBytes(16).toString('hex'); // W3C / OpenTelemetry trace-id shape

const sha256 = (s: string | Buffer): string => createHash('sha256').update(s).digest('hex');

/**
 * Stored `type`: Meta's message type, except Flow completions are stored as `nfm_reply`, matching the
 * §7.2 column comment "text|image|interactive|button|order|nfm_reply|...".
 */
export function storedType(m: NormalizedInboundMessage): string {
  if (m.interactiveType === 'nfm_reply') return 'nfm_reply';
  const rawType = (m.raw as { type?: unknown } | null)?.type;
  return typeof rawType === 'string' ? rawType : m.type;
}

type InboundInsert = Insertable<InboundMessagesTable>;

/** Row for a normalised message. Payload = the redacted message object + the ingress note (GATE: IDEA-WP-02-2). */
export function inboundRow(m: NormalizedInboundMessage, traceId: string): InboundInsert {
  const note = {
    profile_name: m.profileName,
    contact_wa_id: m.fromWaId,
    contact_user_id: m.fromBsuid,
    trace_id: traceId,
  };
  const payload = { ...(m.raw as Record<string, unknown>), [INGRESS_NOTE_KEY]: note };
  return {
    wa_message_id: m.waMessageId,
    phone_number_id: m.phoneNumberId,
    from_wa_id: m.fromWaId,
    from_bsuid: m.fromBsuid,
    type: storedType(m),
    payload: toJsonb(payload),
    context_wamid: m.contextWamid,
    wa_timestamp: m.waTimestamp,
  };
}

/**
 * Row for something we could not normalise: parked with status 'ignored' and `error` set, so it is never
 * processed until an engineer adds a fixture + fixes the schema (§13.7.2). Messages keep their real wamid;
 * everything else gets a content-hash id so Meta's redeliveries stay deduplicated. GATE: IDEA-WP-02-1
 */
export function parkedRow(item: UnparsedItem, rawBody?: Buffer): InboundInsert {
  const base = { from_wa_id: null, from_bsuid: null, context_wamid: null, wa_timestamp: new Date(), status: 'ignored' as const };
  switch (item.kind) {
    case 'message': {
      const rec = (item.raw ?? {}) as Record<string, unknown>;
      return {
        ...base,
        wa_message_id: item.waMessageId ?? `unparsed:message:${sha256(JSON.stringify(item.raw) ?? '')}`,
        phone_number_id: item.phoneNumberId ?? 'unknown',
        from_wa_id: typeof rec.from === 'string' ? rec.from : null,
        type: item.messageType ?? 'unknown',
        payload: toJsonb(item.raw ?? null),
        error: `parse_error: ${item.reason}`.slice(0, 2000),
      };
    }
    case 'status':
      return {
        ...base,
        wa_message_id: `unparsed:status:${sha256(JSON.stringify(item.raw) ?? '')}`,
        phone_number_id: item.phoneNumberId ?? 'unknown',
        type: 'status',
        payload: toJsonb(item.raw ?? null),
        error: `parse_error: ${item.reason}`.slice(0, 2000),
      };
    case 'field':
      return {
        ...base,
        wa_message_id: `field:${item.field}:${sha256(`${item.phoneNumberId ?? ''}|${JSON.stringify(item.raw) ?? ''}`)}`,
        phone_number_id: item.phoneNumberId ?? 'unknown',
        type: `field:${item.field}`,
        payload: toJsonb(item.raw ?? null),
        error: item.reason ? `parse_error: ${item.reason}`.slice(0, 2000) : 'unhandled_field',
      };
    case 'envelope':
      return {
        ...base,
        wa_message_id: `unparsed:envelope:${sha256(rawBody ?? JSON.stringify(item.raw) ?? '')}`,
        phone_number_id: 'unknown',
        type: 'unparsed',
        payload: toJsonb(item.raw ?? null),
        error: `parse_error: ${item.reason}`.slice(0, 2000),
      };
  }
}

export interface IngressDeps {
  db: Db;
  queues: QueueSystem;
  logger: Logger;
}

export interface IngestResult {
  messages: number;
  inserted: number;
  duplicates: number;
  statuses: number;
  parked: number;
  enqueueFailures: number;
}

export class StatusEnqueueError extends Error {
  constructor(cause: unknown) {
    super('could not enqueue status updates', { cause });
    this.name = 'StatusEnqueueError';
  }
}

/**
 * Persist + enqueue one verified webhook body. `body` is the parsed JSON (undefined if the bytes were not
 * JSON); `rawBody` is only used to give an unparseable body a stable dedupe id.
 */
export async function ingestWebhook(deps: IngressDeps, body: unknown, rawBody?: Buffer): Promise<IngestResult> {
  const { db, queues, logger } = deps;
  const input = body === undefined && rawBody ? { raw_text: rawBody.toString('utf8').slice(0, 64 * 1024) } : body;
  const parsed = parseWebhook(input);

  // One message may appear twice in one batch; keep the first (arrival order).
  const seen = new Set<string>();
  const messages = parsed.messages.filter((m) => (seen.has(m.waMessageId) ? false : (seen.add(m.waMessageId), true)));
  const traces = new Map(messages.map((m) => [m.waMessageId, newTraceId()]));
  const rows: InboundInsert[] = [...messages.map((m) => inboundRow(m, traces.get(m.waMessageId)!)), ...parsed.unparsed.map((u) => parkedRow(u, rawBody))];

  let insertedRows: Array<{ id: string; wa_message_id: string }> = [];
  if (rows.length > 0) {
    insertedRows = await db
      .insertInto('inbound_messages')
      .values(rows)
      .onConflict((oc) => oc.column('wa_message_id').doNothing())
      .returning(['id', 'wa_message_id'])
      .execute();
  }
  const insertedByWamid = new Map(insertedRows.map((r) => [r.wa_message_id, r.id]));

  let inserted = 0;
  let enqueueFailures = 0;
  for (const m of messages) {
    const id = insertedByWamid.get(m.waMessageId);
    if (!id) {
      logger.debug({ evt: 'wa.inbound.duplicate', waMessageId: m.waMessageId });
      continue;
    }
    inserted++;
    const traceId = traces.get(m.waMessageId)!;
    logger.info({ evt: 'wa.inbound.received', waMessageId: m.waMessageId, inboundId: id, type: storedType(m), traceId });
    try {
      const job: InboundJobData = { id, waMessageId: m.waMessageId, traceId };
      await queues.add(QUEUES.inbound, 'msg', job, { jobId: inboundJobId(m.waMessageId) });
    } catch (err) {
      enqueueFailures++;
      // Safe: the row is 'received'; requeue-unprocessed picks it up after 2 min (§6.9).
      logger.warn({ evt: 'wa.inbound.enqueue_failed', waMessageId: m.waMessageId, inboundId: id, err });
    }
  }

  for (const u of parsed.unparsed) {
    logger.warn({
      evt: 'wa.webhook.parked',
      kind: u.kind,
      field: u.kind === 'field' ? u.field : undefined,
      waMessageId: u.kind === 'message' || u.kind === 'status' ? u.waMessageId : undefined,
      reason: u.kind === 'field' ? u.reason : u.reason,
    });
  }

  try {
    for (const s of parsed.statuses) {
      await queues.add(QUEUES.waStatus, 'st', toStatusJob(s), { jobId: statusJobId(s) });
    }
  } catch (err) {
    throw new StatusEnqueueError(err);
  }

  return {
    messages: messages.length,
    inserted,
    duplicates: messages.length - inserted,
    statuses: parsed.statuses.length,
    parked: parsed.unparsed.length,
    enqueueFailures,
  };
}

/**
 * `requeue-unprocessed` sweeper (§6.9: every 1 min, `inbound_messages` with status='received' and
 * received_at < now()-2min). Re-enqueues with the same jobId, so a job that is still queued is not doubled.
 * Uses database time (§13.6 rule 10).
 */
export async function requeueUnprocessed(
  deps: IngressDeps,
  opts: { olderThanSeconds?: number; limit?: number } = {},
): Promise<{ requeued: number }> {
  const olderThan = opts.olderThanSeconds ?? 120;
  const rows = await deps.db
    .selectFrom('inbound_messages')
    .select(['id', 'wa_message_id', 'payload'])
    .where('status', '=', 'received')
    .where(sql<boolean>`received_at < now() - make_interval(secs => ${olderThan}::int)`)
    .orderBy('received_at')
    .limit(opts.limit ?? 500)
    .execute();
  for (const r of rows) {
    const note = (r.payload as Record<string, unknown> | null)?.[INGRESS_NOTE_KEY] as { trace_id?: unknown } | undefined;
    const traceId = typeof note?.trace_id === 'string' ? note.trace_id : newTraceId();
    const job: InboundJobData = { id: r.id, waMessageId: r.wa_message_id, traceId };
    await deps.queues.add(QUEUES.inbound, 'msg', job, { jobId: inboundJobId(r.wa_message_id) });
  }
  if (rows.length) deps.logger.warn({ evt: 'wa.inbound.requeued', count: rows.length });
  return { requeued: rows.length };
}
