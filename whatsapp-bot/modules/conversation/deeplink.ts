/**
 * Deep-link tokens - KATALOG.md §8.1 (lines 2561-2634), naming contract §0.9 (`[AMK-P12]`, `[AMK]`, `[AMK-P12.7Q]`).
 *
 *   token   = "[" shop [ "-" product ] [ "." src ] "]"
 *   shop    = UPPER (UPPER | DIGIT){1,5}        ; AMK   (shops.short_code)
 *   product = "P" DIGIT{1,6}                    ; P12   (products.code)
 *   src     = (UPPER | DIGIT){2,4}              ; 7Q    (status_posts.src)
 *
 * The token can be anywhere in the message; customers add words, delete the greeting, retype it by hand.
 * Parsing is pure. Whether the shop exists is decided by the caller (a `loose` match is accepted only if the
 * shop code exists, §8.1 line 2603).
 */

/** §8.1 line 2583: never given to shops. */
export const RESERVED_SHOP_CODES = ['SELL', 'HELP', 'KT', 'MENU', 'STOP'] as const;
export type ReservedShopCode = (typeof RESERVED_SHOP_CODES)[number];

export interface DeepLinkToken {
  /** Upper-cased shop code; absent only for a Model B token with an implied shop (`[P12.7Q]`). */
  shop?: string;
  product?: string;
  src?: string;
  /** true when matched without brackets ("AMK P12" typed by hand) - accept only if the shop exists. */
  loose: boolean;
  /** One of the reserved codes (`[SELL]`, `[HELP]` ...): a command, not a shop. */
  reserved?: ReservedShopCode;
}

// §8.1 line 2596-2597, verbatim apart from the src part also tolerating spaces before the closing bracket.
const TOKEN = /\[\s*([A-Z][A-Z0-9]{1,5})\s*(?:-\s*(P\d{1,6}))?\s*(?:\.\s*([A-Z0-9]{2,4}))?\s*\]/i;
const LOOSE = /\b([A-Z][A-Z0-9]{1,5})[\s-]+(P\d{1,6})\b/i;
/** Model B (§8.1 line 2621): the shop is implied by phone_number_id, so `[P12]` / `[P12.7Q]` name a product. */
// Model B only: `[P12]` reads as a product of the implied shop; elsewhere it is a (2-6 char) shop code. GATE: IDEA-WP-04-3
const PRODUCT_ONLY = /\[\s*(P\d{1,6})\s*(?:\.\s*([A-Z0-9]{2,4}))?\s*\]/i;

const RESERVED = new Set<string>(RESERVED_SHOP_CODES);

/**
 * Before matching: fold full-width / compatibility characters (`［AMK-P12］`), and undo URL-encoding that some
 * clients leave in the pre-filled text (`%5BAMK-P12%5D`). ⚠️ §8.1 line 2633 (brackets mangled in captions).
 */
function clean(text: string): string {
  let t = text.normalize('NFKC');
  if (/%5B|%5D|%2E/i.test(t)) {
    try {
      t = decodeURIComponent(t.replace(/\+/g, ' '));
    } catch {
      t = t.replace(/%5B/gi, '[').replace(/%5D/gi, ']').replace(/%2E/gi, '.');
    }
  }
  return t;
}

export interface ParseDeepLinkOptions {
  /** Model B number: a product-only token names a product of the implied shop. */
  shopImplied?: boolean;
}

/** §8.1 `parseDeepLink`. Returns null when the text carries no token. */
export function parseDeepLink(text: string | null | undefined, opts: ParseDeepLinkOptions = {}): DeepLinkToken | null {
  if (!text) return null;
  const t = clean(text);
  if (opts.shopImplied) {
    const p = PRODUCT_ONLY.exec(t);
    if (p) return { product: p[1]!.toUpperCase(), ...(p[2] ? { src: p[2].toUpperCase() } : {}), loose: false };
  }
  const m = TOKEN.exec(t);
  if (m) {
    const shop = m[1]!.toUpperCase();
    const token: DeepLinkToken = { shop, loose: false };
    if (m[2]) token.product = m[2].toUpperCase();
    if (m[3]) token.src = m[3].toUpperCase();
    if (!token.product && RESERVED.has(shop)) token.reserved = shop as ReservedShopCode;
    return token;
  }
  const l = LOOSE.exec(t);
  if (l) {
    const shop = l[1]!.toUpperCase();
    if (RESERVED.has(shop)) return null; // "KT 4821"-style text is not a product link
    return { shop, product: l[2]!.toUpperCase(), loose: true };
  }
  return null;
}

/** `[AMK-P12.7Q]` - the canonical token text (for pre-fill builders and tests). */
export function formatDeepLink(t: { shop?: string; product?: string; src?: string }): string {
  return `[${t.shop ?? ''}${t.shop && t.product ? '-' : ''}${t.product ?? ''}${t.src ? `.${t.src}` : ''}]`;
}
