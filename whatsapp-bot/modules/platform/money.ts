/**
 * Money - KATALOG.md §13.6 rule 1, §7.1.
 *
 * Money is integer kobo, always. ₦15,000 = 1_500_000 kobo. Floats never touch money.
 * Columns end in `_kobo` and are `bigint`; in TypeScript money is the branded integer `Kobo`.
 * Number.MAX_SAFE_INTEGER kobo is about ₦90 trillion, so `number` is safe for single amounts.
 */

export type Kobo = number & { readonly __brand: 'Kobo' };

export class MoneyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyError';
  }
}

/** Brand a value as kobo. Rejects anything that is not a safe integer (no floats, NaN, Infinity). */
export const kobo = (n: number): Kobo => {
  if (typeof n !== 'number' || !Number.isSafeInteger(n)) {
    throw new MoneyError(`kobo must be a safe integer, got ${String(n)}`);
  }
  return n as Kobo;
};

/** Non-negative kobo (prices, totals). */
export const nonNegativeKobo = (n: number): Kobo => {
  const k = kobo(n);
  if (k < 0) throw new MoneyError(`amount must be >= 0 kobo, got ${k}`);
  return k;
};

/**
 * Naira -> kobo. ONLY for parsing seller input ("15000", "15.5k" already expanded by the parser).
 * Rejects more than 2 decimal places of naira so a float artefact never becomes money.
 */
export const naira = (n: number): Kobo => {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new MoneyError(`naira must be finite, got ${String(n)}`);
  const k = Math.round(n * 100);
  if (Math.abs(k - n * 100) > 1e-6) throw new MoneyError(`naira has more than 2 decimal places: ${n}`);
  return kobo(k);
};

/** Parse a bigint/numeric value coming back from SQL (string, number or bigint) with a safety check. */
export const koboFromDb = (v: string | number | bigint): Kobo => {
  if (typeof v === 'bigint') {
    if (v > BigInt(Number.MAX_SAFE_INTEGER) || v < BigInt(Number.MIN_SAFE_INTEGER)) {
      throw new MoneyError(`kobo out of safe range: ${v}`);
    }
    return kobo(Number(v));
  }
  if (typeof v === 'string') {
    if (!/^-?[0-9]+$/.test(v)) throw new MoneyError(`kobo from db must be an integer string, got "${v}"`);
    return kobo(Number(v));
  }
  return kobo(v);
};

export const addKobo = (...xs: Kobo[]): Kobo => kobo(xs.reduce((a, b) => a + b, 0));
export const subKobo = (a: Kobo, b: Kobo): Kobo => kobo(a - b);
/** Unit price × quantity. Quantity must be a non-negative integer. */
export const mulKobo = (unit: Kobo, qty: number): Kobo => {
  if (!Number.isSafeInteger(qty) || qty < 0) throw new MoneyError(`qty must be a non-negative integer, got ${qty}`);
  return kobo(unit * qty);
};

/** Percentage fee in basis points, integer maths, half-up rounding at the last step (§9.9). */
export const pct = (amount: Kobo, bps: number): Kobo => {
  if (!Number.isSafeInteger(bps) || bps < 0) throw new MoneyError(`bps must be a non-negative integer, got ${bps}`);
  return kobo(Math.floor((amount * bps + 5_000) / 10_000));
};

const groupThousands = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * Format kobo as Naira for display: 1_500_000 -> "₦15,000", 1_500_050 -> "₦15,000.50", -250_000 -> "-₦2,500".
 * Deterministic (no locale data dependency). formatNaira(kobo(3_500_000)) === '₦35,000'.
 */
export const formatNaira = (k: Kobo): string => {
  const v = kobo(k);
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  const whole = Math.trunc(abs / 100);
  const frac = abs % 100;
  return `${sign}₦${groupThousands(String(whole))}${frac ? '.' + String(frac).padStart(2, '0') : ''}`;
};
