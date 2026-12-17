/**
 * Forward-only status merge - KATALOG.md §6.9 "Status callbacks" (SQL verbatim below), §5.1 F31 (keep the
 * furthest status, never downgrade, never overwrite `failed`), §5.3 R5 (`pricing_category` from the status
 * webhook's `pricing` object), §13.6 rule 3 (key (wa_message_id, status)).
 *
 * GATE: IDEA-WP-02-4 - §13.3 rule 2 / §13.6 rule 5 make modules/notify the writer of outbound_messages,
 * while WP-02 is assigned the status merge. Implemented here (the webhook side) until the gate decides;
 * notify may re-export it unchanged.
 */
import { sql } from 'kysely';
import type { Db, DbExecutor, OutboundStatus } from '@katalog/platform';
import { STATUS_RANK, type WaDeliveryStatus, type WaStatusUpdate } from './contract.js';

export interface StatusState {
  status: OutboundStatus;
  statusRank: number;
}

/**
 * Pure merge (the SQL below implements exactly this). Returns the next state, or null when the update must
 * be ignored. `queued` rows (rank 0) advance to anything; `failed` is terminal; equal rank does not move.
 */
export function mergeStatus(current: StatusState, incoming: WaDeliveryStatus): StatusState | null {
  if (current.status === 'failed') return null; // never overwrite failed (F31)
  const rank = STATUS_RANK[incoming];
  if (incoming === 'failed' || current.statusRank < rank) return { status: incoming, statusRank: rank };
  return null; // never downgrade
}

export type StatusApplyOutcome = 'applied' | 'stale' | 'orphan';

/**
 * Apply one status callback to outbound_messages.
 *  - 'applied': the row moved forward.
 *  - 'stale':   the row exists but is already at/after this status (or failed): nothing changes.
 *  - 'orphan':  no row has this wamid yet - Meta's webhook can beat our send call storing the wamid (§6.9);
 *               the wa-status job retries, then logs it as an orphan.
 * Pricing (R5) is filled once, whichever callback carries it first, even when the status itself is stale.
 */
export async function applyStatusUpdate(db: Db | DbExecutor, s: WaStatusUpdate): Promise<StatusApplyOutcome> {
  const rank = STATUS_RANK[s.status];
  const errorCode = s.errors?.[0]?.code ?? null;
  const ts = s.timestamp.toISOString();
  // §6.9 SQL, plus sent_at/failed_at bookkeeping columns from §7.2 (COALESCE: first value wins).
  // GATE: IDEA-WP-02-8 - delivered_at stays NULL when 'read' beats 'delivered' (kept verbatim until decided).
  const updated = await sql<{ id: string }>`
    UPDATE outbound_messages
    SET status = ${s.status}, status_rank = ${rank}, error_code = COALESCE(${errorCode}::int, error_code),
        sent_at      = COALESCE(sent_at,      CASE WHEN ${s.status}::text = 'sent'      THEN ${ts}::timestamptz END),
        delivered_at = COALESCE(delivered_at, CASE WHEN ${s.status}::text = 'delivered' THEN ${ts}::timestamptz END),
        read_at      = COALESCE(read_at,      CASE WHEN ${s.status}::text = 'read'      THEN ${ts}::timestamptz END),
        failed_at    = COALESCE(failed_at,    CASE WHEN ${s.status}::text = 'failed'    THEN ${ts}::timestamptz END)
    WHERE wa_message_id = ${s.waMessageId}
      AND status <> 'failed'
      AND (status_rank < ${rank} OR ${s.status}::text = 'failed')
    RETURNING id`.execute(db);

  const outcome: StatusApplyOutcome = updated.rows.length > 0 ? 'applied' : 'stale';
  if (outcome === 'stale') {
    const exists = await db.selectFrom('outbound_messages').select('id').where('wa_message_id', '=', s.waMessageId).executeTakeFirst();
    if (!exists) return 'orphan';
  }
  if (s.pricing && (s.pricing.category !== undefined || s.pricing.billable !== undefined)) {
    await db
      .updateTable('outbound_messages')
      .set({
        pricing_category: sql`COALESCE(pricing_category, ${s.pricing.category ?? null}::text)`,
        billable: sql`COALESCE(billable, ${s.pricing.billable ?? null}::boolean)`,
      })
      .where('wa_message_id', '=', s.waMessageId)
      .where((eb) => eb.or([eb('pricing_category', 'is', null), eb('billable', 'is', null)]))
      .execute();
  }
  return outcome === 'applied' ? 'applied' : 'stale';
}
