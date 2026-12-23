/**
 * Shapes follow the naming contract in CLAUDE.md §3 (shops, products, variants;
 * codes P12 / V1). The web app is a catalogue only: it keeps no orders and no
 * customer details (IDEA-WP-22-2).
 */
export type Shop = {
  id: string;
  name: string;
  /** amaka-styles - the public link is /s/<slug> */
  slug: string;
  /** AMK */
  code: string;
  /** E.164 without the plus */
  phone: string;
  tagline: string;
  /** where the seller is, in their words: "Lekki, Lagos". GATE: IDEA-WP-22-4 */
  location?: string;
  /** profile photo customers see on the shop: a file under the uploads folder */
  logo?: string | null;
  /**
   * The seller's product sections, in the order the shop shows them. A product
   * joins one through its `category`. GATE: IDEA-WP-22-4
   */
  sections?: string[];
  /**
   * Usernames this shop had before, newest first. Old links keep working and
   * forward to the current username; no other shop can take them. GATE: IDEA-WP-22-4
   */
  former_slugs?: string[];
  /** set the first time the seller shares anything */
  shared_at?: string | null;
  next_product_no: number;
  created_at: string;
};

/** The part of a shop its customers' browsers are sent. */
export type PublicShop = Omit<Shop, "former_slugs" | "shared_at" | "next_product_no" | "created_at">;

export type Variant = {
  id: string;
  /** V1 */
  code: string;
  name: string;
  /** null = same price as the product */
  price_kobo: number | null;
  /** null = not counted */
  stock: number | null;
};

export type Product = {
  id: string;
  shop_id: string;
  /** P12 */
  code: string;
  name: string;
  description: string;
  price_kobo: number;
  /**
   * The former price, shown struck through with the % off when it is higher
   * than price_kobo. null or missing = no sale. GATE: IDEA-WP-22-4
   */
  compare_at_kobo?: number | null;
  /** Free-text group the shop page filters by ("Dresses", "Bags"). "" or missing = none. GATE: IDEA-WP-22-4 */
  category?: string;
  /** null = not counted. Ignored when the product has variants. */
  stock: number | null;
  is_active: boolean;
  /** file names under the uploads folder, served at /media/<name> */
  images: string[];
  variants: Variant[];
  created_at: string;
  updated_at: string;
};

export type Db = {
  version: 1;
  shop: Shop | null;
  products: Product[];
};

export type ActionResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string };
