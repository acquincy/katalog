/** §9.7 amount matching (pure), §7.4 flags, §9.9 fees, §9.5 references. */
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { kobo, type OrderStatus } from '@katalog/platform';
import { AUTO_REFUND_MIN_KOBO, decideMatch, toStockGone } from './matching.js';
import { katalogFeeKobo } from './fees.js';
import { issueIdempotencyKey, parseTransferReference, transferReference } from './references.js';

const T = kobo(3_500_000);
const m = (orderStatus: OrderStatus, prior: number, amount: number) =>
  decideMatch({ orderStatus, totalKobo: T, priorReceivedKobo: kobo(prior), amountKobo: kobo(amount) });

describe('decideMatch - the §9.7 table', () => {
  it('E1 exact before expiry -> paid', () => {
    expect(m('awaiting_payment', 0, 3_500_000)).toMatchObject({ rule: 'E1', orderAction: 'mark_paid', refund: null, isPartial: false, isOverpayment: false, flags: [] });
  });

  it('U1 underpayment -> stays awaiting_payment, outstanding is the top-up', () => {
    expect(m('awaiting_payment', 0, 3_400_000)).toMatchObject({
      rule: 'U1',
      orderAction: 'hold_for_top_up',
      outstandingKobo: 100_000,
      isPartial: true,
      flags: ['underpaid'],
      refund: null,
    });
  });

  it('U1 then top-up: cumulative R = T -> E1', () => {
    expect(m('awaiting_payment', 3_400_000, 100_000)).toMatchObject({ rule: 'E1', receivedKobo: 3_500_000 });
  });

  it('O1 overpayment -> paid, surplus refunded (auto at >= ₦200, offered below)', () => {
    expect(m('awaiting_payment', 0, 3_850_000)).toMatchObject({
      rule: 'O1',
      orderAction: 'mark_paid',
      isOverpayment: true,
      flags: ['overpaid'],
      refund: { amountKobo: 350_000, mode: 'auto', reason: 'overpayment' },
    });
    expect(m('awaiting_payment', 0, 3_515_000).refund).toEqual({ amountKobo: 15_000, mode: 'offer', reason: 'overpayment' });
    expect(m('awaiting_payment', 0, 3_500_000 + AUTO_REFUND_MIN_KOBO).refund?.mode).toBe('auto');
  });

  it('L1 late payment to an expired order -> mark_paid_late; L2 when stock is gone -> refund R in full', () => {
    const l1 = m('expired', 0, 3_500_000);
    expect(l1).toMatchObject({ rule: 'L1', orderAction: 'mark_paid_late', flags: ['late_payment'], refund: null });
    expect(toStockGone(l1)).toMatchObject({ rule: 'L2', orderAction: 'none', refund: { amountKobo: 3_500_000, mode: 'auto', reason: 'stock_gone' } });
    expect(m('expired', 0, 3_600_000)).toMatchObject({ rule: 'L1', flags: ['late_payment', 'overpaid'], refund: { amountKobo: 100_000 } });
  });

  it('L3 late partial payment (D-30) -> order stays expired, everything received is refunded, flags underpaid + late_payment', () => {
    expect(m('expired', 1_000_000, 1_000_000)).toMatchObject({
      rule: 'L3',
      orderAction: 'none',
      isPartial: true,
      refund: { amountKobo: 2_000_000, mode: 'auto', reason: 'late_partial' },
      flags: ['underpaid', 'late_payment'],
    });
    // the canonical text: ₦34,000 against KT-4821 (₦35,000), nothing paid before
    expect(m('expired', 0, 3_400_000)).toMatchObject({ rule: 'L3', refund: { amountKobo: 3_400_000, mode: 'auto' } });
    // below ₦200 the refund is offered by chat (§9.7 l.3219)
    expect(m('expired', 0, 15_000).refund).toEqual({ amountKobo: 15_000, mode: 'offer', reason: 'late_partial' });
  });

  it('D1 a second payment after paid -> this payment refunded in full', () => {
    for (const s of ['paid', 'out_for_delivery', 'delivered'] as const) {
      expect(m(s, 3_500_000, 3_500_000)).toMatchObject({ rule: 'D1', orderAction: 'none', isOverpayment: true, refund: { amountKobo: 3_500_000, reason: 'duplicate' } });
    }
  });

  it('C1 payment for a cancelled / declined / refunded order -> refund in full, order stays terminal', () => {
    for (const s of ['cancelled', 'declined', 'refunded'] as const) {
      expect(m(s, 0, 3_500_000)).toMatchObject({ rule: 'C1', orderAction: 'none', refund: { amountKobo: 3_500_000, reason: 'order_closed' } });
    }
  });

  it('X1 an order that should have no account -> ops review, nothing automated', () => {
    for (const s of ['draft', 'pending_confirmation', 'confirmed'] as const) expect(m(s, 0, 3_500_000)).toMatchObject({ rule: 'X1', orderAction: 'ops_review', refund: null });
  });

  it('rejects floats and negatives', () => {
    expect(() => decideMatch({ orderStatus: 'awaiting_payment', totalKobo: T, priorReceivedKobo: kobo(0), amountKobo: 1.5 as never })).toThrow();
    expect(() => decideMatch({ orderStatus: 'awaiting_payment', totalKobo: T, priorReceivedKobo: kobo(-1), amountKobo: kobo(1) })).toThrow();
  });

  it('property: money is never silently lost or kept (rule zero)', () => {
    const statuses: OrderStatus[] = ['awaiting_payment', 'expired', 'paid', 'out_for_delivery', 'delivered', 'cancelled', 'declined', 'refunded'];
    fc.assert(
      fc.property(fc.constantFrom(...statuses), fc.integer({ min: 1, max: 1e9 }), fc.integer({ min: 0, max: 1e9 }), fc.integer({ min: 1, max: 1e9 }), (s, t, prior, amt) => {
        const d = decideMatch({ orderStatus: s, totalKobo: kobo(t), priorReceivedKobo: kobo(prior), amountKobo: kobo(amt) });
        const R = prior + amt;
        expect(d.receivedKobo).toBe(R);
        expect(d.isPartial).toBe(R < t);
        expect(d.isOverpayment).toBe(R > t);
        const kept = d.orderAction === 'mark_paid' || d.orderAction === 'mark_paid_late' ? Math.min(R, t) : 0;
        const waiting = d.orderAction === 'hold_for_top_up' ? R : 0;
        const refunded = d.refund?.amountKobo ?? 0;
        // Every kobo received on THIS order is either applied to it, held for a top-up, or refunded.
        if (s === 'awaiting_payment' || s === 'expired') expect(kept + waiting + refunded).toBe(R);
        else expect(refunded).toBe(amt);
        if (d.refund) expect(d.refund.mode).toBe(d.refund.amountKobo >= AUTO_REFUND_MIN_KOBO ? 'auto' : 'offer');
      }),
    );
  });
});

describe('fees (§9.9 / §14.8) and references (§9.5)', () => {
  it('Starter fee on ₦35,000 is ₦525; min ₦150; cap ₦1,500; never above the amount', () => {
    expect(katalogFeeKobo(kobo(3_500_000), 'starter')).toBe(52_500);
    expect(katalogFeeKobo(kobo(500_000), 'starter')).toBe(15_000);
    expect(katalogFeeKobo(kobo(50_000_000), 'starter')).toBe(150_000);
    expect(katalogFeeKobo(kobo(10_000), 'starter')).toBe(10_000);
    expect(katalogFeeKobo(kobo(3_500_000), 'growth')).toBe(26_250);
    expect(katalogFeeKobo(kobo(3_500_000), 'pro')).toBe(17_500);
  });

  it('reference KT-4821-1 and the pay:issue idempotency key', () => {
    expect(transferReference('KT-4821', 1)).toBe('KT-4821-1');
    expect(parseTransferReference('KT-4821-2')).toEqual({ orderCode: 'KT-4821', attempt: 2 });
    expect(parseTransferReference('ACCT-1')).toBeNull();
    expect(() => transferReference('kt-1', 1)).toThrow();
    expect(() => transferReference('KT-4821', 0)).toThrow();
    expect(issueIdempotencyKey('0193f6a0-0000-7000-8000-000000000001', 1)).toBe('pay:issue:0193f6a0-0000-7000-8000-000000000001:1');
  });
});
