/**
 * Phone normalisation - KATALOG.md §7.8 (lines 2505-2558), §13.6 rule 2 (line 5324).
 *
 * The ONLY phone parser in the codebase (§13.6 rule 2: "nothing else in the codebase parses phone numbers").
 * Storage format is E.164 without the plus: `2348031234567`.
 *
 * §7.8 documents the required behaviour as a hand-written function plus acceptance cases; its decision
 * (line 2551) is that production delegates validation to `libphonenumber-js` with Nigeria as the default
 * region, so the metadata keeps up with new NCC ranges (0702x, 0704x, 0912x ...). This file does exactly that:
 * the §7.8 pre-processing (strip punctuation, `00` / `+234 0` / `0803` / `803` forms) decides WHICH number was
 * meant, libphonenumber-js (`/max` metadata, which knows number types) decides whether it is a real mobile.
 * GATE: IDEA-WP-04-1 (verify-answer for the §7.8 prefix-range ⚠️).
 *
 * Where it is used (§7.8): seller-typed numbers (payout contact, staff numbers, the delivery phone in the
 * checkout Flow). The webhook `from` / `wa_id` is already E.164 without plus and is stored as-is, never
 * re-normalised - use `isE164NoPlus` to check it, not `normalisePhone`.
 */
import { parsePhoneNumberFromString, type NumberType } from 'libphonenumber-js/max';

/** E.164 without '+' - the storage format (same pattern as the §7.2 CHECK on `customers.wa_id`). */
export const E164_NO_PLUS_RE = /^[1-9][0-9]{7,14}$/;

export function isE164NoPlus(s: unknown): s is string {
  return typeof s === 'string' && E164_NO_PLUS_RE.test(s);
}

/** Number types we accept as "a mobile someone can WhatsApp". Toll-free, premium, landline etc. are refused. */
const MOBILE_TYPES: ReadonlySet<NumberType> = new Set<NumberType>(['MOBILE', 'FIXED_LINE_OR_MOBILE']);

export interface NormalisePhoneOptions {
  /**
   * Accept non-Nigerian numbers when they are written internationally (`+233 ...` / `00233 ...`).
   * §7.8 (line 2512, test `'+233 24 123 4567' -> '233241234567'`) says yes; default true.
   */
  allowInternational?: boolean;
}

function validMobile(e164WithPlus: string, country?: 'NG'): string | null {
  const p = parsePhoneNumberFromString(e164WithPlus);
  if (!p || !p.isValid()) return null;
  if (country && p.country !== country) return null;
  const type = p.getType();
  if (!type || !MOBILE_TYPES.has(type)) return null;
  return p.number.slice(1); // '+2348031234567' -> '2348031234567'
}

/**
 * Returns E.164 without '+' (e.g. "2348031234567"), or null if the input is not a valid Nigerian mobile
 * (or, written with `+`/`00`, a valid mobile elsewhere). Never throws.
 *
 *   normalisePhone('0803 123 4567')      -> '2348031234567'
 *   normalisePhone('+234 803 123 4567')  -> '2348031234567'
 *   normalisePhone('234-803-123-4567')   -> '2348031234567'
 *   normalisePhone('803 123 4567')       -> '2348031234567'
 *   normalisePhone('+2340803 123 4567')  -> '2348031234567'   (the common "+234 0803" mistake)
 *   normalisePhone('(0815) 555-0000')    -> '2348155550000'
 *   normalisePhone('0201234567')         -> null              (landline)
 *   normalisePhone('+233 24 123 4567')   -> '233241234567'
 */
export function normalisePhone(input: string | null | undefined, defaultCountry: 'NG' = 'NG', opts: NormalisePhoneOptions = {}): string | null {
  void defaultCountry; // Nigeria is the only default region at Stage 1 (pan-African later, §7.8 line 2512)
  if (typeof input !== 'string') return null;
  const trimmed = input.normalize('NFKC').trim();
  if (!trimmed || trimmed.length > 40) return null;
  // Only digits and the usual separators; letters mean it is not a phone number ("call me 0803..." is not parsed).
  if (!/^[+\d\s().\-/]+$/.test(trimmed)) return null;
  const hadPlus = trimmed.startsWith('+');
  let s = trimmed.replace(/\D/g, '');
  let international = hadPlus;
  if (!hadPlus && s.startsWith('00')) {
    s = s.slice(2); // 00234803... / 00233... (§7.8 line 2512: '+' or '00' means international)
    international = true;
  }
  if (s.length === 0) return null;

  if (s.startsWith('234')) {
    let nsn = s.slice(3);
    if (nsn.startsWith('0')) nsn = nsn.slice(1); // common error: +234 0803...
    if (nsn.length !== 10) return null;
    return validMobile(`+234${nsn}`, 'NG');
  }
  if (!international && s.length === 11 && s.startsWith('0')) {
    return validMobile(`+234${s.slice(1)}`, 'NG'); // 08031234567
  }
  if (!international && s.length === 10 && !s.startsWith('0')) {
    return validMobile(`+234${s}`, 'NG'); // 8031234567
  }
  if (international && (opts.allowInternational ?? true) && s.length >= 8 && s.length <= 15 && !s.startsWith('0')) {
    return validMobile(`+${s}`); // other country, e.g. +233 (Ghana), validated by libphonenumber
  }
  return null;
}

/** `https://wa.me/<e164NoPlus>` (§7.8 "Building wa.me links"), optionally with pre-filled text. */
export function waMeLink(e164NoPlus: string, text?: string): string {
  if (!isE164NoPlus(e164NoPlus)) throw new Error('waMeLink needs an E.164 number without plus');
  return text ? `https://wa.me/${e164NoPlus}?text=${encodeURIComponent(text)}` : `https://wa.me/${e164NoPlus}`;
}
