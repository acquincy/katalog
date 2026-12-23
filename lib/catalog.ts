import { formatNaira } from "./money";
import { samplePhotoKey, samplePhotoPath } from "./sample-photos";
import type { Product, Shop, Variant } from "./types";

/** Pure helpers shared by the seller screens and the public shop. */

export function variantPrice(product: Product, variant: Variant | null | undefined): number {
  return variant?.price_kobo ?? product.price_kobo;
}

export function lowestPrice(product: Product): number {
  if (product.variants.length === 0) return product.price_kobo;
  return Math.min(...product.variants.map((v) => variantPrice(product, v)));
}

export function hasPriceRange(product: Product): boolean {
  if (product.variants.length === 0) return false;
  const prices = new Set(product.variants.map((v) => variantPrice(product, v)));
  return prices.size > 1;
}

export function priceLabel(product: Product): string {
  const price = formatNaira(lowestPrice(product));
  return hasPriceRange(product) ? `From ${price}` : price;
}

/** The struck-through former price, when it is really higher than today's. */
export function wasPrice(product: Product): number | null {
  const was = product.compare_at_kobo ?? null;
  return was !== null && was > lowestPrice(product) ? was : null;
}

/** Whole-number percent off, e.g. 20 for ₦40,000 → ₦32,000. null when not on sale. */
export function percentOff(product: Product): number | null {
  const was = wasPrice(product);
  if (was === null) return null;
  const pct = Math.floor(((was - lowestPrice(product)) * 100) / was);
  return pct >= 1 ? pct : null;
}

export function categoryOf(product: Product): string {
  return (product.category ?? "").trim();
}

/** The shop's categories in first-seen order, with how many products each holds. */
export function categoriesOf(products: Product[]): { name: string; count: number }[] {
  const counts = new Map<string, { name: string; count: number }>();
  for (const p of products) {
    const name = categoryOf(p);
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { name, count: 1 });
  }
  return [...counts.values()];
}

/** Added in the last 7 days, so the shop can flag it as new. `now` keeps this pure. */
/**
 * The shop's sections in the seller's order, each with its products: first the
 * ones the seller made (even empty ones), then any category only a product
 * names. Matching ignores case. Products with no section are left out.
 */
export function sectionsOf(shop: Pick<Shop, "sections">, products: Product[]): { name: string; products: Product[] }[] {
  const out: { name: string; products: Product[] }[] = [];
  const byKey = new Map<string, { name: string; products: Product[] }>();
  const add = (name: string) => {
    const key = name.toLowerCase();
    let entry = byKey.get(key);
    if (!entry) {
      entry = { name, products: [] };
      byKey.set(key, entry);
      out.push(entry);
    }
    return entry;
  };
  for (const name of shop.sections ?? []) if (name.trim()) add(name.trim());
  for (const p of products) {
    const name = categoryOf(p);
    if (name) add(name).products.push(p);
  }
  return out;
}

export function isNew(product: Product, now: number): boolean {
  return now - Date.parse(product.created_at) < 7 * 24 * 60 * 60 * 1000;
}

/** null = not counted, so always available. */
export function stockOf(product: Product, variantId: string | null): number | null {
  if (product.variants.length === 0) return product.stock;
  const variant = product.variants.find((v) => v.id === variantId);
  return variant ? variant.stock : null;
}

export function totalStock(product: Product): number | null {
  if (product.variants.length === 0) return product.stock;
  if (product.variants.some((v) => v.stock === null)) return null;
  return product.variants.reduce((sum, v) => sum + (v.stock ?? 0), 0);
}

export function isSoldOut(product: Product): boolean {
  return totalStock(product) === 0;
}

/** The first free link for a name: amaka-styles, then amaka-styles-2, -3 ... */
export function freeSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  let slug = base;
  for (let n = 2; used.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

export function shopPath(shop: Pick<Shop, "slug">): string {
  return `/s/${shop.slug}`;
}

export function productPath(shop: Pick<Shop, "slug">, product: Pick<Product, "code">): string {
  return `/s/${shop.slug}/p/${product.code.toLowerCase()}`;
}

export function mediaPath(name: string): string {
  const sample = samplePhotoKey(name);
  if (sample) return samplePhotoPath(sample);
  return `/media/${name}`;
}

/** The text a seller posts next to a product photo. */
export function productCaption(product: Product, url: string): string {
  const was = wasPrice(product);
  const lines = [`${product.name} - ${priceLabel(product)}${was ? ` (was ${formatNaira(was)})` : ""}`];
  if (product.description.trim()) lines.push(product.description.trim());
  if (product.variants.length > 0) {
    lines.push(`Available in: ${product.variants.map((v) => v.name).join(", ")}`);
  }
  lines.push("", `Order here 👉 ${url}`);
  return lines.join("\n");
}

export function shopCaption(shop: Shop, url: string): string {
  const lines = [`Shop ${shop.name} online.`];
  if (shop.tagline.trim()) lines.push(shop.tagline.trim());
  lines.push("", `See everything and order here 👉 ${url}`);
  return lines.join("\n");
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** The rules for a username (the shop's slug): returns what is wrong, or null. */
export function usernameProblem(username: string): string | null {
  if (username.length < 3) return "3 characters min";
  if (username.length > 30) return "30 characters max";
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(username)) return "Letters, numbers, dashes";
  return null;
}

/** "Amaka Styles" → "AMK" */
export function shopCodeFrom(name: string): string {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, "");
  if (letters.length === 0) return "SHP";
  const consonants = letters.slice(1).replace(/[AEIOU]/g, "");
  return (letters[0] + consonants + letters.slice(1)).slice(0, 3).padEnd(3, "X");
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words[0]?.[0] ?? "K").concat(words[1]?.[0] ?? "").toUpperCase();
}

/** Short "2h ago" style time. `now` is passed in so this stays pure. */
export function timeAgo(iso: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}

/** Everything the share sheet needs to post one thing (a product or the whole shop). */
export type ShareTarget = {
  title: string;
  url: string;
  caption: string;
  /** the shop's username, shown in place of the link: "@amaka-styles" */
  handle: string;
  /** file name under /media, when there is a photo to post with it */
  image: string | null;
  /** the shop's name, and the price as shown; null when the whole shop is shared */
  shop: string;
  price: string | null;
  /** every photo a TikTok post can show, cover first */
  photos: string[];
};

export function productShareTarget(shop: Shop, product: Product, origin: string): ShareTarget {
  const url = `${origin}${productPath(shop, product)}`;
  return {
    title: product.name,
    url,
    caption: productCaption(product, url),
    handle: `@${shop.slug}`,
    image: product.images[0] ?? null,
    shop: shop.name,
    price: priceLabel(product),
    photos: product.images,
  };
}

export function shopShareTarget(shop: Shop, origin: string, products: Product[] = []): ShareTarget {
  const url = `${origin}${shopPath(shop)}`;
  return {
    title: shop.name,
    url,
    caption: shopCaption(shop, url),
    handle: `@${shop.slug}`,
    image: null,
    shop: shop.name,
    price: null,
    photos: coverPhotos(products, 4),
  };
}

/** The first photo of each product a customer can buy now, up to `most`. */
export function coverPhotos(products: Product[], most: number): string[] {
  return products
    .filter((p) => p.is_active && !isSoldOut(p))
    .flatMap((p) => p.images.slice(0, 1))
    .slice(0, most);
}

/** TikTok captions cannot carry a working link, so they point to the one in the seller's bio. */
export function tiktokCaption(caption: string, url: string): string {
  const words = caption
    .replaceAll(url, "")
    .replace(/(See everything and order here|Order here)?\s*👉?\s*$/u, "")
    .trimEnd();
  return `${words}\n\nOrder from the link in my bio.`.trimStart();
}

/** The most words a description may hold. */
export const MAX_DESCRIPTION_WORDS = 50;
/** And the most letters, or one "word" could be a book. The database refuses more too. */
export const MAX_DESCRIPTION_CHARS = 600;

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}
