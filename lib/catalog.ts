import { formatNaira } from "./money";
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

export function stockLabel(product: Product): string {
  const stock = totalStock(product);
  if (stock === null) return "In stock";
  if (stock === 0) return "Sold out";
  return `${stock} left`;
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
  return `/media/${name}`;
}

/** The text a seller posts next to a product photo. */
export function productCaption(product: Product, url: string): string {
  const lines = [`${product.name} - ${priceLabel(product)}`];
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
  /** file name under /media, when there is a photo to post with it */
  image: string | null;
};

export function productShareTarget(shop: Shop, product: Product, origin: string): ShareTarget {
  const url = `${origin}${productPath(shop, product)}`;
  return {
    title: product.name,
    url,
    caption: productCaption(product, url),
    image: product.images[0] ?? null,
  };
}

export function shopShareTarget(shop: Shop, origin: string): ShareTarget {
  const url = `${origin}${shopPath(shop)}`;
  return { title: shop.name, url, caption: shopCaption(shop, url), image: null };
}
