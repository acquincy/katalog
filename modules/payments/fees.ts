/**
 * Katalog's per-order fee, collected at source via Paystack `transaction_charge` (KATALOG.md §9.9, §14.8).
 * §14.8 owns pricing: Starter 1.5% min ₦150 cap ₦1,500; Growth 0.75% min ₦100 cap ₦750; Pro 0.5% min ₦100 cap ₦500.
 * Integer kobo, basis points, half-up at the last step (§9.9 rounding rule). The fee never exceeds the amount.
 */
import { kobo, pct, type Kobo } from '@katalog/platform';

export type Plan = 'starter' | 'growth' | 'pro';

export const PLAN_FEES: Readonly<Record<Plan, { bps: number; minKobo: number; capKobo: number }>> = Object.freeze({
  starter: { bps: 150, minKobo: 15_000, capKobo: 150_000 },
  growth: { bps: 75, minKobo: 10_000, capKobo: 75_000 },
  pro: { bps: 50, minKobo: 10_000, capKobo: 50_000 },
});

/** katalogFeeKobo(3_500_000, 'starter') === 52_500 (₦525, the §9.9 worked example). */
export function katalogFeeKobo(totalKobo: Kobo, plan: Plan): Kobo {
  const p = PLAN_FEES[plan];
  const raw = pct(totalKobo, p.bps);
  return kobo(Math.min(totalKobo, Math.min(p.capKobo, Math.max(p.minKobo, raw))));
}
