/**
 * Payments-owned tables: `virtual_accounts`, `payments` (KATALOG.md §7.2 "5. money"; §13.3 rule 2 - only this
 * module writes them). Tenant-scoped functions take `shopId` first (§13.6 rule 8).
 */
import { koboFromDb, toJsonb, type DbExecutor, type Kobo, type Logger, type Tx } from '@katalog/platform';
import { sql } from 'kysely';
import type { TransferAccount } from './provider.js';

/**
 * Record an issued per-order account (§9.5: INSERT virtual_accounts(active)). Idempotent on
 * (provider, provider_ref); returns the stored row id either way.
 */
export async function saveVirtualAccount(
  tx: Tx,
  shopId: string,
  p: { orderId: string; account: TransferAccount },
): Promise<{ id: string; inserted: boolean }> {
  const a = p.account;
  const ins = await tx
    .insertInto('virtual_accounts')
    .values({
      shop_id: shopId,
      order_id: p.orderId,
      provider: a.provider,
      provider_ref: a.providerRef,
      account_number: a.accountNumber,
      bank_name: a.bankName,
      account_name: a.accountName,
      amount_kobo: a.amount,
      expires_at: a.expiresAt,
    })
    .onConflict((oc) => oc.columns(['provider', 'provider_ref']).doNothing())
    .returning('id')
    .executeTakeFirst();
  if (ins) return { id: ins.id, inserted: true };
  const row = await tx
    .selectFrom('virtual_accounts')
    .select('id')
    .where('provider', '=', a.provider)
    .where('provider_ref', '=', a.providerRef)
    .executeTakeFirstOrThrow();
  return { id: row.id, inserted: false };
}

/** Sum of successful payments on an order, in kobo (R in §9.7). */
export async function sumSuccessfulKobo(tx: Tx, shopId: string, orderId: string, excludePaymentId?: string): Promise<Kobo> {
  let q = tx
    .selectFrom('payments')
    .select(sql<string>`coalesce(sum(amount_received_kobo), 0)::bigint`.as('total'))
    .where('shop_id', '=', shopId)
    .where('order_id', '=', orderId)
    .where('status', '=', 'successful');
  if (excludePaymentId) q = q.where('id', '<>', excludePaymentId);
  const r = await q.executeTakeFirstOrThrow();
  return koboFromDb(r.total);
}

export type OpsReason =
  | 'not_found_at_provider'
  | 'reference_mismatch'
  | 'reference_not_issued_by_us'
  | 'invalid_provider_response'
  | 'amount_differs_from_webhook'
  | 'unexpected_order_status'
  | 'order_not_found'
  | 'reversed_after_paid'
  | 'reversed_while_pending'
  | 'refund_due';

/**
 * The §9.6/§9.7 "ops queue" (24 h SLA). §7.2 defines no ops-queue table, so a case is an append-only
 * `audit_log` row (action 'payment.ops_review') plus an error-level log that alerting picks up.
 * GATE: IDEA-WP-05-4. Never messages a customer or seller.
 */
export async function recordOpsReview(
  ex: DbExecutor,
  logger: Logger,
  p: { shopId: string | null; provider: string; reference: string; paymentId?: string; reason: OpsReason; details?: Record<string, unknown> },
): Promise<void> {
  logger.error({ evt: 'payments.ops_review', provider: p.provider, reference: p.reference, paymentId: p.paymentId, reason: p.reason, ...p.details });
  await ex
    .insertInto('audit_log')
    .values({
      shop_id: p.shopId,
      actor_type: 'system',
      actor_id: 'payments-worker',
      action: 'payment.ops_review',
      target_type: 'payment',
      target_id: p.paymentId ?? `${p.provider}:${p.reference}`,
      after: toJsonb({ reason: p.reason, provider: p.provider, reference: p.reference, ...(p.details ?? {}) }),
      via: `provider:${p.provider}`,
    })
    .execute();
}
