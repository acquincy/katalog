/**
 * Phones are stored E.164 without the plus (CLAUDE.md rule 2): 2348030000001.
 * This is the only place that turns typed numbers into that shape.
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null;
  }
  // 0803 000 0001
  if (/^0[789]\d{9}$/.test(digits)) return `234${digits.slice(1)}`;
  // 803 000 0001
  if (/^[789]\d{9}$/.test(digits)) return `234${digits}`;
  // 234 803 000 0001
  if (/^234[789]\d{9}$/.test(digits)) return digits;
  return null;
}

/** 2348030000001 → "+234 803 000 0001" */
export function formatPhone(e164: string): string {
  if (/^234\d{10}$/.test(e164)) {
    return `+234 ${e164.slice(3, 6)} ${e164.slice(6, 9)} ${e164.slice(9)}`;
  }
  return `+${e164}`;
}

/** How a number reads on a shop card: a Nigerian one the local way, "0803 000 0001". */
export function localPhone(e164: string): string {
  if (/^234\d{10}$/.test(e164)) {
    return `0${e164.slice(3, 6)} ${e164.slice(6, 9)} ${e164.slice(9)}`;
  }
  return `+${e164}`;
}

export function whatsappLink(e164: string, text?: string): string {
  const base = `https://wa.me/${e164}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
