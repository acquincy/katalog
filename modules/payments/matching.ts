/**
 * Amount matching rules - KATALOG.md §9.7 (lines 3198-3222), §7.4 (is_partial / is_overpayment).
 *
 * Pure function, no I/O (§13.6 rule 7). `T` = orders.total_kobo, `R` = sum of `successful` payments on the
 * order INCLUDING this one, tolerance ₦0 (exact). Rule zero: money is never silently lost and never silently
 * kept - every decision ends in `paid`, an automatic refund (or refund offer below ₦200), or ops review.
 *
 * L1 vs L2 (late payment, stock still there or gone) is decided by the orders port at transition time:
 * this function returns L1 with `orderAction: 'mark_paid_late'`; the caller switches to L2 if re-reservation fails.
 * L3 (D-30): a late payment that, with earlier payments, still does not cover T - the order stays `expired` and
 * everything received is refunded.
 */
import { kobo, subKobo, type Kobo, type OrderStatus } from '@katalog/platform';

/** §9.7 rows. U2 (an underpaid order expires) belongs to the expiry path, not to a payment arriving. */
export type MatchRule = 'E1' | 'U1' | 'U2' | 'O1' | 'L1' | 'L2' | 'L3' | 'D1' | 'C1' | 'X1';
/** Labels on orders.flags (§7.2: "labels, not states"). */
export type OrderFlag = 'underpaid' | 'overpaid' | 'late_payment';
export type OrderAction = 'mark_paid' | 'mark_paid_late' | 'hold_for_top_up' | 'none' | 'ops_review';

/** §9.7: automatic refunds of surplus/orphaned money at >= ₦200; below that the refund is offered by chat. */
export const AUTO_REFUND_MIN_KOBO = 20_000;
/** §9.7 U1: reservations extended 60 min for the top-up. */
export const TOP_UP_EXTENSION_MINUTES = 60;

export interface RefundDue {
  amountKobo: Kobo;
  mode: 'auto' | 'offer';
  reason: 'overpayment' | 'duplicate' | 'order_closed' | 'expired_underpaid' | 'late_partial' | 'stock_gone';
}

export interface MatchInput {
  orderStatus: OrderStatus;
  totalKobo: Kobo;
  /** Sum of successful payments on the order before this one. */
  priorReceivedKobo: Kobo;
  /** This payment's verified amount. */
  amountKobo: Kobo;
}

export interface MatchDecision {
  rule: MatchRule;
  /** R after this payment. */
  receivedKobo: Kobo;
  isPartial: boolean;
  isOverpayment: boolean;
  orderAction: OrderAction;
  /** T - R when positive (U1: what the top-up account must receive). */
  outstandingKobo: Kobo;
  refund: RefundDue | null;
  flags: OrderFlag[];
}

export const refundDue = (amountKobo: Kobo, reason: RefundDue['reason']): RefundDue | null =>
  amountKobo > 0 ? { amountKobo, mode: amountKobo >= AUTO_REFUND_MIN_KOBO ? 'auto' : 'offer', reason } : null;

export function decideMatch(input: MatchInput): MatchDecision {
  const { orderStatus, totalKobo: T, priorReceivedKobo, amountKobo } = input;
  for (const [k, v] of Object.entries({ T, priorReceivedKobo, amountKobo })) {
    if (!Number.isSafeInteger(v) || v < 0) throw new Error(`${k} must be non-negative integer kobo`);
  }
  const R = kobo(priorReceivedKobo + amountKobo);
  const base = {
    receivedKobo: R,
    // §7.4: flags follow the cumulative amount against the order total.
    isPartial: R < T,
    isOverpayment: R > T,
    outstandingKobo: R < T ? subKobo(T, R) : kobo(0),
  };

  switch (orderStatus) {
    case 'awaiting_payment':
      if (R < T) return { ...base, rule: 'U1', orderAction: 'hold_for_top_up', refund: null, flags: ['underpaid'] };
      if (R === T) return { ...base, rule: 'E1', orderAction: 'mark_paid', refund: null, flags: [] };
      return { ...base, rule: 'O1', orderAction: 'mark_paid', refund: refundDue(subKobo(R, T), 'overpayment'), flags: ['overpaid'] };

    case 'expired':
      if (R >= T) {
        return {
          ...base,
          rule: 'L1',
          orderAction: 'mark_paid_late',
          refund: R > T ? refundDue(subKobo(R, T), 'overpayment') : null,
          flags: R > T ? ['late_payment', 'overpaid'] : ['late_payment'],
        };
      }
      // L3 (D-30): late partial - order stays expired, everything received (R) is refunded in full.
      return { ...base, rule: 'L3', orderAction: 'none', refund: refundDue(R, 'late_partial'), flags: ['underpaid', 'late_payment'] };

    case 'paid':
    case 'out_for_delivery':
    case 'delivered':
      // D1: a second successful payment after paid - this payment is refunded in full; the order stays as it is.
      return { ...base, rule: 'D1', orderAction: 'none', refund: refundDue(amountKobo, 'duplicate'), flags: [] };

    case 'cancelled':
    case 'declined':
    case 'refunded':
      // C1: payment for a terminal order - refund this payment in full, order stays terminal.
      return { ...base, rule: 'C1', orderAction: 'none', refund: refundDue(amountKobo, 'order_closed'), flags: [] };

    case 'draft':
    case 'pending_confirmation':
    case 'confirmed':
      // No account should exist for these states (§7.3: the VA is issued on confirmed -> awaiting_payment).
      return { ...base, rule: 'X1', orderAction: 'ops_review', refund: null, flags: [] };
  }
}

/** L2: late payment and re-reservation failed - full refund of everything received (§9.7). */
export function toStockGone(d: MatchDecision): MatchDecision {
  return { ...d, rule: 'L2', orderAction: 'none', refund: refundDue(d.receivedKobo, 'stock_gone'), flags: ['late_payment'] };
}
