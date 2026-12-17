/**
 * Payments worker core: verify -> CAS -> match -> order transition -> outbox (KATALOG.md §9.5 line 3091,
 * §9.6 gate 3, §9.7, §7.4).
 *
 * 1. Gate 3 - GET verify from the provider (the source of truth; the webhook body is never trusted). Checks:
 *    found, same reference, currency NGN, status, maps to a `virtual_accounts` row we issued, and the verified
 *    amount equals what the webhook claimed. Any mismatch -> payment stays `pending`, ops review, no messages.
 * 2. One transaction, serialised per order (advisory lock): payments pending→successful (CAS on status, so a
 *    second worker on the same reference finds status <> 'pending' and exits), §9.7 matching, order transition
 *    through the orders port, VA → paid, event `payment.received`, audit_log. COMMIT.
 * Provider still "pending" -> PaymentStillPendingError (job retries with backoff, §6.9).
 */
import { sql } from 'kysely';
import {
  advisoryXactLock,
  emitEvent,
  kobo,
  koboFromDb,
  setShopScope,
  toJsonb,
  type Db,
  type JsonValue,
  type Logger,
} from '@katalog/platform';
import { PaymentStillPendingError, ProviderError } from './errors.js';
import { decideMatch, toStockGone, TOP_UP_EXTENSION_MINUTES, type MatchDecision, type MatchRule } from './matching.js';
import type { OrdersPaymentPort } from './orders-port.js';
import type { PaymentProvider, VerifiedPayment } from './provider.js';
import { recordOpsReview, sumSuccessfulKobo, type OpsReason } from './store.js';

export interface VerifyDeps {
  db: Db;
  logger: Logger;
  orders: OrdersPaymentPort;
}

export type VerifyOutcome =
  | { outcome: 'applied'; paymentId: string; rule: MatchRule; decision: MatchDecision }
  | { outcome: 'duplicate'; paymentId: string }
  | { outcome: 'failed'; paymentId: string }
  | { outcome: 'reversed'; paymentId: string }
  | { outcome: 'ops_review'; reason: OpsReason; paymentId?: string };

/** Thrown inside the transaction when the order changed under us; the job retries from scratch. */
export class OrderChangedConcurrentlyError extends Error {
  constructor(orderId: string) {
    super(`order ${orderId} changed concurrently; retrying payment job`);
    this.name = 'OrderChangedConcurrentlyError';
  }
}

const NON_RETRYABLE_PROVIDER_CODES = new Set(['invalid_response', 'not_found', 'bad_request']);

type Source = 'webhook' | 'reconciliation' | 'customer_tap';

export async function verifyAndApplyPayment(
  deps: VerifyDeps,
  provider: PaymentProvider,
  reference: string,
  opts: { source: Source } = { source: 'webhook' },
): Promise<VerifyOutcome> {
  const { db, logger } = deps;
  const existing = await db
    .selectFrom('payments')
    .select(['id', 'shop_id', 'status'])
    .where('provider', '=', provider.name)
    .where('provider_reference', '=', reference)
    .executeTakeFirst();
  if (existing && (existing.status === 'failed' || existing.status === 'reversed')) {
    return { outcome: 'duplicate', paymentId: existing.id };
  }

  const ops = async (reason: OpsReason, details: Record<string, unknown> = {}): Promise<VerifyOutcome> => {
    await recordOpsReview(db, logger, { shopId: existing?.shop_id ?? null, provider: provider.name, reference, paymentId: existing?.id, reason, details });
    return { outcome: 'ops_review', reason, paymentId: existing?.id };
  };

  // ---- gate 3: the verify API ----
  let verified: VerifiedPayment | null;
  try {
    verified = await provider.verifyPayment(reference);
  } catch (err) {
    if (err instanceof ProviderError && NON_RETRYABLE_PROVIDER_CODES.has(err.code)) {
      return ops('invalid_provider_response', { error: err.message });
    }
    throw err; // network / 5xx / 429 / unauthorized -> retry with backoff, dead-letter pages ops (§6.9)
  }
  if (!verified) return ops('not_found_at_provider');
  if (verified.providerReference !== reference) return ops('reference_mismatch', { verifiedReference: verified.providerReference });
  if (verified.status === 'pending') {
    if (existing?.status === 'successful') return { outcome: 'duplicate', paymentId: existing.id };
    throw new PaymentStillPendingError(reference);
  }
  if (existing?.status === 'successful' && verified.status !== 'reversed') return { outcome: 'duplicate', paymentId: existing.id };

  const v = verified;
  return db.transaction().execute(async (tx): Promise<VerifyOutcome> => {
    const txOps = async (reason: OpsReason, shopId: string | null, paymentId: string | undefined, details: Record<string, unknown> = {}) => {
      await recordOpsReview(tx, logger, { shopId, provider: provider.name, reference, paymentId, reason, details });
      return { outcome: 'ops_review' as const, reason, paymentId };
    };

    const va = await tx
      .selectFrom('virtual_accounts')
      .selectAll()
      .where('provider', '=', provider.name)
      .where('provider_ref', '=', v.accountReference)
      .forUpdate()
      .executeTakeFirst();
    if (!va) return txOps('reference_not_issued_by_us', existing?.shop_id ?? null, existing?.id, { accountReference: v.accountReference });

    await setShopScope(tx, va.shop_id);
    await advisoryXactLock(tx, `payorder:${va.order_id}`);

    let pay = await tx
      .selectFrom('payments')
      .selectAll()
      .where('provider', '=', provider.name)
      .where('provider_reference', '=', reference)
      .forUpdate()
      .executeTakeFirst();
    if (!pay) {
      // Reconciliation / customer tap found it before any webhook: same code path as the webhook (§9.8).
      pay = await tx
        .insertInto('payments')
        .values({
          shop_id: va.shop_id,
          virtual_account_id: va.id,
          provider: provider.name,
          provider_reference: reference,
          status: 'pending',
          amount_expected_kobo: va.amount_kobo,
          amount_received_kobo: v.amountReceived,
          raw: toJsonb({ source: opts.source }),
          received_at: sql<Date>`now()`,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
      if (opts.source === 'reconciliation') logger.warn({ evt: 'payments.found_by_recon', provider: provider.name, reference });
    }
    if (pay.shop_id !== va.shop_id) return txOps('reference_mismatch', va.shop_id, pay.id, { reason: 'payment shop differs from account shop' });

    // ---- reversal of an already-successful payment (F1) ----
    if (pay.status === 'successful') {
      if (v.status !== 'reversed') return { outcome: 'duplicate', paymentId: pay.id };
      const upd = await tx
        .updateTable('payments')
        .set({ status: 'reversed', raw: toJsonb(v.raw as JsonValue) })
        .where('id', '=', pay.id)
        .where('status', '=', 'successful')
        .executeTakeFirst();
      if (Number(upd.numUpdatedRows) === 0) return { outcome: 'duplicate', paymentId: pay.id };
      // F1: never auto-unship; if the order was paid it goes to ops review (§7.4, §9.7).
      await recordOpsReview(tx, logger, { shopId: va.shop_id, provider: provider.name, reference, paymentId: pay.id, reason: 'reversed_after_paid', details: { orderId: va.order_id } });
      return { outcome: 'reversed', paymentId: pay.id };
    }
    if (pay.status !== 'pending') return { outcome: 'duplicate', paymentId: pay.id };

    // ---- gate 3 amount check: the verified amount must equal what the signed webhook claimed ----
    const claimed = webhookClaimedAmount(pay.raw);
    if (claimed !== null && claimed !== v.amountReceived) {
      return txOps('amount_differs_from_webhook', va.shop_id, pay.id, { claimedKobo: claimed, verifiedKobo: v.amountReceived });
    }

    // ---- provider says failed / reversed while we were pending ----
    if (v.status === 'failed' || v.status === 'reversed') {
      await tx
        .updateTable('payments')
        .set({ status: 'failed', raw: toJsonb(v.raw as JsonValue), verified_at: sql<Date>`now()` })
        .where('id', '=', pay.id)
        .where('status', '=', 'pending')
        .execute();
      if (v.status === 'reversed') await recordOpsReview(tx, logger, { shopId: va.shop_id, provider: provider.name, reference, paymentId: pay.id, reason: 'reversed_while_pending' });
      logger.info({ evt: 'payment.failed', provider: provider.name, reference, paymentId: pay.id });
      return { outcome: 'failed', paymentId: pay.id };
    }

    // ---- successful: match against the order (§9.7) ----
    const order = await deps.orders.loadOrder(tx, va.shop_id, va.order_id);
    if (!order) return txOps('order_not_found', va.shop_id, pay.id, { orderId: va.order_id });
    const prior = await sumSuccessfulKobo(tx, va.shop_id, va.order_id, pay.id);
    let decision = decideMatch({ orderStatus: order.status, totalKobo: order.totalKobo, priorReceivedKobo: prior, amountKobo: v.amountReceived });
    if (decision.orderAction === 'ops_review') {
      return txOps('unexpected_order_status', va.shop_id, pay.id, { orderStatus: order.status, orderCode: order.code });
    }

    const cas = await tx
      .updateTable('payments')
      .set({
        status: 'successful',
        order_id: va.order_id,
        virtual_account_id: va.id,
        amount_expected_kobo: koboFromDb(va.amount_kobo),
        amount_received_kobo: v.amountReceived,
        fee_kobo: v.providerFee,
        is_partial: decision.isPartial,
        is_overpayment: decision.isOverpayment,
        payer_name: v.payerName ?? null,
        payer_bank: v.payerBank ?? null,
        raw: toJsonb(v.raw as JsonValue),
        verified_at: sql<Date>`now()`,
      })
      .where('id', '=', pay.id)
      .where('status', '=', 'pending')
      .executeTakeFirst();
    if (Number(cas.numUpdatedRows) === 0) return { outcome: 'duplicate', paymentId: pay.id };

    // ---- order transition through the orders port (§7.3) ----
    const base = { shopId: va.shop_id, orderId: va.order_id };
    switch (decision.orderAction) {
      case 'mark_paid': {
        const r = await deps.orders.markPaid(tx, { ...base, from: 'awaiting_payment', paymentId: pay.id, flags: decision.flags });
        if (r !== 'paid') throw new OrderChangedConcurrentlyError(va.order_id);
        break;
      }
      case 'mark_paid_late': {
        const r = await deps.orders.markPaid(tx, { ...base, from: 'expired', paymentId: pay.id, flags: decision.flags });
        if (r === 'lost_race') throw new OrderChangedConcurrentlyError(va.order_id);
        if (r === 'stock_gone') {
          decision = toStockGone(decision);
          const ok = await deps.orders.markRefunded(tx, { ...base, from: 'expired', reason: 'late_payment_stock_gone' });
          if (!ok) throw new OrderChangedConcurrentlyError(va.order_id);
        }
        break;
      }
      case 'hold_for_top_up':
        await deps.orders.holdForTopUp(tx, { ...base, extendMinutes: TOP_UP_EXTENSION_MINUTES, flags: decision.flags });
        break;
      case 'none':
        if (decision.flags.length) await deps.orders.addFlags(tx, { ...base, flags: decision.flags });
        break;
    }

    if (decision.rule === 'E1' || decision.rule === 'O1' || decision.rule === 'L1') {
      await tx.updateTable('virtual_accounts').set({ status: 'paid' }).where('id', '=', va.id).execute();
    }

    // ---- outbox + audit, same transaction (§13.6 rule 9) ----
    const payload = {
      paymentId: pay.id,
      orderId: va.order_id,
      orderCode: order.code,
      rule: decision.rule,
      provider: provider.name,
      providerReference: reference,
      amountReceivedKobo: v.amountReceived,
      totalKobo: order.totalKobo,
      receivedSumKobo: decision.receivedKobo,
      outstandingKobo: decision.outstandingKobo,
      isPartial: decision.isPartial,
      isOverpayment: decision.isOverpayment,
      flags: decision.flags,
      refund: decision.refund ? { amountKobo: decision.refund.amountKobo, mode: decision.refund.mode, reason: decision.refund.reason } : null,
    } satisfies JsonValue;
    // GATE: IDEA-WP-05-2 - one payment.received per verified payment, emitted by payments (§6.5 line 1523).
    await emitEvent(tx, { type: 'payment.received', shopId: va.shop_id, aggregateType: 'payment', aggregateId: pay.id, payload });
    await tx
      .insertInto('audit_log')
      .values({
        shop_id: va.shop_id,
        actor_type: 'provider',
        actor_id: provider.name,
        action: 'payment.verified',
        target_type: 'payment',
        target_id: pay.id,
        before: toJsonb({ status: 'pending' }),
        after: toJsonb({ status: 'successful', rule: decision.rule, amountKobo: v.amountReceived }),
        via: opts.source === 'webhook' ? `webhook:${provider.name}` : opts.source,
      })
      .execute();
    if (decision.refund) {
      // Refund execution (§9.10, pay:refund:<payment_id>:<seq>) is not part of WP-05; the case is visible to ops.
      await recordOpsReview(tx, logger, {
        shopId: va.shop_id,
        provider: provider.name,
        reference,
        paymentId: pay.id,
        reason: 'refund_due',
        details: { rule: decision.rule, amountKobo: decision.refund.amountKobo, mode: decision.refund.mode },
      });
    }
    logger.info({ evt: 'payment.verified', provider: provider.name, reference, paymentId: pay.id, rule: decision.rule, amountKobo: v.amountReceived });
    return { outcome: 'applied', paymentId: pay.id, rule: decision.rule, decision };
  });
}

function webhookClaimedAmount(raw: unknown): number | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { source?: unknown; data?: { amount?: unknown } };
  if (r.source !== 'webhook') return null;
  const a = r.data?.amount;
  return typeof a === 'number' && Number.isSafeInteger(a) ? kobo(a) : null;
}

