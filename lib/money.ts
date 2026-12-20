/**
 * Money is integer kobo everywhere (CLAUDE.md rule 1). Floats never touch money:
 * parsing works on the digits of the string, formatting on integer division.
 */
export type Kobo = number & { readonly __brand: "Kobo" };

export function kobo(n: number): Kobo {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new Error(`Not a valid kobo amount: ${n}`);
  }
  return n as Kobo;
}

/** "35,000" | "₦35,000.50" | "35000" → kobo. Returns null when it is not a clean amount. */
export function parseNairaToKobo(input: string): Kobo | null {
  const cleaned = input.replace(/[₦,\s]/g, "").replace(/^NGN/i, "");
  const m = /^(\d{1,11})(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!m) return null;
  const naira = Number.parseInt(m[1], 10);
  const fraction = m[2] ? Number.parseInt(m[2].padEnd(2, "0"), 10) : 0;
  return kobo(naira * 100 + fraction);
}

function group(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 3500000 → "₦35,000"; 3500050 → "₦35,000.50" */
export function formatNaira(amountKobo: number): string {
  const naira = Math.trunc(amountKobo / 100);
  const fraction = amountKobo % 100;
  return fraction === 0
    ? `₦${group(naira)}`
    : `₦${group(naira)}.${String(fraction).padStart(2, "0")}`;
}

/** The value to put back into a price input: 3500000 → "35,000" */
export function koboToInput(amountKobo: number): string {
  return formatNaira(amountKobo).slice(1);
}

/** Keeps what the seller types looking like money: "35000" → "35,000" */
export function formatMoneyTyping(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = cleaned.split(".");
  const digits = whole.replace(/^0+(?=\d)/, "").slice(0, 11);
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  if (rest.length === 0) return grouped;
  return `${grouped || "0"}.${rest.join("").slice(0, 2)}`;
}

/** For tight spots: ₦70,000 stays, ₦125,400 → "₦125k", ₦1,250,000 → "₦1.2m". Rounds down. */
export function formatNairaCompact(amountKobo: number): string {
  const naira = Math.trunc(amountKobo / 100);
  if (naira < 100_000) return `₦${group(naira)}`;
  if (naira < 1_000_000) return `₦${Math.trunc(naira / 1000)}k`;
  const [unit, suffix] = naira < 1_000_000_000 ? [1_000_000, "m"] : [1_000_000_000, "bn"];
  const tenths = Math.trunc(naira / (unit / 10));
  return `₦${Math.trunc(tenths / 10)}${tenths % 10 ? `.${tenths % 10}` : ""}${suffix}`;
}
