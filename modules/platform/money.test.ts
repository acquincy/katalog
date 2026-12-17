import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { addKobo, formatNaira, kobo, koboFromDb, MoneyError, mulKobo, naira, nonNegativeKobo, pct, subKobo, type Kobo } from './money.js';

describe('money (§13.6 rule 1)', () => {
  it('formats the canonical example: ₦35,000 = 3500000 kobo (§0.5)', () => {
    expect(formatNaira(kobo(3_500_000))).toBe('₦35,000');
    expect(formatNaira(kobo(1_500_000))).toBe('₦15,000');
    expect(formatNaira(kobo(500_000))).toBe('₦5,000');
    expect(formatNaira(kobo(3_750_000))).toBe('₦37,500');
  });

  it('formats kobo fractions, zero, large and negative amounts', () => {
    expect(formatNaira(kobo(0))).toBe('₦0');
    expect(formatNaira(kobo(1_500_050))).toBe('₦15,000.50');
    expect(formatNaira(kobo(1))).toBe('₦0.01');
    expect(formatNaira(kobo(125_000_000))).toBe('₦1,250,000');
    expect(formatNaira(kobo(-250_000))).toBe('-₦2,500');
  });

  it('kobo() rejects non-integers', () => {
    expect(() => kobo(1.5)).toThrow(MoneyError);
    expect(() => kobo(Number.NaN)).toThrow(MoneyError);
    expect(() => kobo(Number.POSITIVE_INFINITY)).toThrow(MoneyError);
    expect(() => kobo(Number.MAX_SAFE_INTEGER + 1)).toThrow(MoneyError);
    expect(() => kobo('100' as unknown as number)).toThrow(MoneyError);
  });

  it('naira() parses seller input to kobo and refuses sub-kobo precision', () => {
    expect(naira(15_000)).toBe(1_500_000);
    expect(naira(15_000.5)).toBe(1_500_050);
    expect(naira(0.1 + 0.2)).toBe(30); // float artefact within tolerance rounds to 30 kobo
    expect(() => naira(1.234)).toThrow(MoneyError);
  });

  it('nonNegativeKobo rejects negatives', () => {
    expect(() => nonNegativeKobo(-1)).toThrow(MoneyError);
    expect(nonNegativeKobo(0)).toBe(0);
  });

  it('pct() is integer basis-point maths with half-up rounding (§9.9)', () => {
    expect(pct(kobo(3_500_000), 150)).toBe(52_500); // 1.5% of ₦35,000 = ₦525
    expect(pct(kobo(1), 5_000)).toBe(1); // 0.5 kobo rounds half-up to 1
    expect(pct(kobo(1), 4_999)).toBe(0);
    expect(pct(kobo(333), 3_333)).toBe(111); // 110.9889 -> 111
    expect(() => pct(kobo(100), 1.5)).toThrow(MoneyError);
  });

  it('arithmetic helpers stay integral', () => {
    expect(addKobo(kobo(3_000_000), kobo(500_000))).toBe(3_500_000);
    expect(subKobo(kobo(3_500_000), kobo(500_000))).toBe(3_000_000);
    expect(mulKobo(kobo(1_500_000), 2)).toBe(3_000_000);
    expect(() => mulKobo(kobo(100), 1.5)).toThrow(MoneyError);
  });

  it('koboFromDb parses bigint strings with a safety check', () => {
    expect(koboFromDb('3500000')).toBe(3_500_000);
    expect(koboFromDb(3_500_000n)).toBe(3_500_000);
    expect(() => koboFromDb('35.5')).toThrow(MoneyError);
    expect(() => koboFromDb(2n ** 60n)).toThrow(MoneyError);
  });

  describe('properties (fast-check, §13.7.1)', () => {
    const amount = fc.integer({ min: 0, max: 10_000_000_000 }).map((n) => n as Kobo);
    const qty = fc.integer({ min: 1, max: 99 });

    it('order total equals the sum of line totals', () => {
      fc.assert(
        fc.property(fc.array(fc.tuple(amount, qty), { minLength: 1, maxLength: 20 }), (lines) => {
          const lineTotals = lines.map(([unit, q]) => mulKobo(unit, q));
          const total = addKobo(...lineTotals);
          expect(Number.isSafeInteger(total)).toBe(true);
          expect(total).toBe(lines.reduce((s, [u, q]) => s + u * q, 0));
        }),
      );
    });

    it('fee maths never produces a negative seller share and never exceeds the amount', () => {
      fc.assert(
        fc.property(amount, fc.integer({ min: 0, max: 10_000 }), (a, bps) => {
          const fee = pct(a, bps);
          expect(Number.isInteger(fee)).toBe(true);
          expect(fee).toBeGreaterThanOrEqual(0);
          expect(a - fee).toBeGreaterThanOrEqual(0);
        }),
      );
    });

    it('formatNaira always renders an integer kobo value with grouping and the ₦ sign', () => {
      fc.assert(
        fc.property(amount, (a) => {
          const s = formatNaira(a);
          expect(s).toMatch(/^₦\d{1,3}(,\d{3})*(\.\d{2})?$/);
          const back = Math.round(Number(s.replace(/[₦,]/g, '')) * 100);
          expect(back).toBe(a);
        }),
      );
    });
  });
});
