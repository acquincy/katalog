/**
 * Phones are stored E.164 without the plus (CLAUDE.md rule 2): 2348030000001.
 * This is the only place that turns typed numbers into that shape.
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // +234 0803 000 0001: the 0 is only for calls inside Nigeria
    const number = digits.replace(/^2340(?=[789]\d{9}$)/, "234");
    return /^[1-9]\d{7,14}$/.test(number) ? number : null; // no country code starts with 0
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

/** For logs, which never carry a full number (CLAUDE.md rule 13): "•••• 0001". */
export function maskPhone(e164: string): string {
  return `•••• ${e164.slice(-4)}`;
}
