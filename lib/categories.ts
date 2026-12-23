/**
 * Product categories with a ready-made measure for each, so a seller picks a
 * category and taps the sizes they sell instead of typing them.
 * GATE: IDEA-WP-22-5 - a product keeps its category in `category` and each size
 * it comes in as a variant (V1, V2 ...), so the naming contract is untouched.
 */
export type ProductCategory = {
  name: string;
  /** what the options are called on the form: "Sizes", "Storage" ... */
  measure: string;
  /** the ready-made options, smallest first; empty = sold as one piece */
  options: readonly string[];
  /** shown in the empty "Add your own" box: one that is not in the list above */
  example: string;
};

export const PRODUCT_CATEGORIES: readonly ProductCategory[] = [
  { name: "Clothing", measure: "Sizes", options: ["XS", "S", "M", "L", "XL", "XXL"], example: "UK 12" },
  { name: "Shoes", measure: "Shoe sizes (EU)", options: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45"], example: "46" },
  { name: "Fabric", measure: "Yards", options: ["1 yd", "2 yd", "4 yd", "5 yd", "6 yd", "12 yd"], example: "3 yd" },
  { name: "Hair and wigs", measure: "Length in inches", options: ["10", "12", "14", "16", "18", "20", "22", "24"], example: "26" },
  { name: "Beauty and perfume", measure: "Volume", options: ["10ml", "30ml", "50ml", "100ml", "200ml"], example: "75ml" },
  { name: "Food and drinks", measure: "Weight", options: ["250g", "500g", "1kg", "2kg", "5kg", "10kg"], example: "750g" },
  { name: "Phones and gadgets", measure: "Storage", options: ["64GB", "128GB", "256GB", "512GB"], example: "1TB" },
  // anything a customer picks between: a colour, a scent, a pack
  { name: "Other", measure: "Options", options: [], example: "Red, or Pack of 6" },
];

/** The most options one product may carry. */
export const MAX_OPTIONS = 12;
/** The longest one option may be. */
export const MAX_OPTION_LENGTH = 20;

export function findCategory(name: string | null | undefined): ProductCategory | null {
  const key = (name ?? "").trim().toLowerCase();
  if (!key) return null;
  return PRODUCT_CATEGORIES.find((c) => c.name.toLowerCase() === key) ?? null;
}

/**
 * A typed or tapped list of options made safe to store: trimmed, no blanks, no
 * repeats (case ignored), at most MAX_OPTIONS, each at most MAX_OPTION_LENGTH.
 */
export function cleanOptions(raw: readonly unknown[]): string[] {
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const name = item.replace(/\s+/g, " ").trim().slice(0, MAX_OPTION_LENGTH);
    if (!name || out.some((o) => o.toLowerCase() === name.toLowerCase())) continue;
    out.push(name);
    if (out.length === MAX_OPTIONS) break;
  }
  return out;
}

/**
 * The options in the category's own order (S before M before L), with any the
 * seller added themselves kept at the end in the order given.
 */
export function orderOptions(category: string | null | undefined, options: readonly string[]): string[] {
  const preset = findCategory(category)?.options ?? [];
  const rank = (o: string) => {
    const i = preset.findIndex((p) => p.toLowerCase() === o.toLowerCase());
    return i === -1 ? preset.length : i;
  };
  return options
    .map((o, i) => ({ o, i }))
    .sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
    .map((x) => x.o);
}
