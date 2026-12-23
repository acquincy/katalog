import { createHash } from "node:crypto";
import { checkProduct, checkShop, type Flag } from "./content-check";
import type { Product, Shop } from "./types";

/** What the admin has decided about shops and products, and what still needs a look. GATE: IDEA-WP-22-18 */

export type TakeDown = {
  /** the seller is shown this */
  reason: string;
  at: string;
  /** what it looked like then, a shop with all its products, so an edit since can be spotted */
  fingerprint: string;
  /** the photos that went down with it: /media stops serving them to customers */
  images: string[];
};

export type Moderation = {
  version: 1;
  /** by shop id and product id */
  shops: Record<string, TakeDown>;
  products: Record<string, TakeDown>;
  /** flagged, looked at and fine; holds until the content changes */
  approved: Record<string, { at: string; fingerprint: string }>;
};

export const NO_MODERATION: Moderation = { version: 1, shops: {}, products: {}, approved: {} };

export type ShopRecord = { workspace: string; shop: Shop; products: Product[] };

function hash(parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
}

const flagKeys = (flags: Flag[]) => flags.map((f) => `${f.rule}:${f.found}`).sort();

/** Changes when the words, photos or flags change. A normal price or stock change does not count. */
export function productFingerprint(p: Product, flags: Flag[]): string {
  return hash([p.name, p.description, p.category ?? "", p.images, p.variants.map((v) => v.name), flagKeys(flags)]);
}

export function shopFingerprint(s: Shop, flags: Flag[]): string {
  return hash([s.name, s.slug, s.tagline, s.location ?? "", s.logo ?? "", s.phone, s.sections ?? [], flagKeys(flags)]);
}

/** One shop or product as the admin sees it. */
export type Checked = {
  kind: "shop" | "product";
  id: string;
  title: string;
  image: string | null;
  flags: Flag[];
  fingerprint: string;
  takenDown: { reason: string; at: string } | null;
  /** taken down, and the seller has edited it since */
  editedSince: boolean;
  /** what a take-down remembers: for a shop, its products too */
  whole: string;
  /** customers can open it now */
  live: boolean;
  needsReview: boolean;
};

export type CheckedProduct = Checked & { kind: "product"; product: Product; shop: Shop };
export type CheckedShop = Checked & { kind: "shop"; shop: Shop; products: CheckedProduct[]; workspace: string };

/** Runs every check over every shop. */
export function checkAll(records: ShopRecord[], moderation: Moderation): CheckedShop[] {
  const everyShop = records.map((r) => r.shop);
  return records.map(({ shop, products, workspace }) => {
    const shopDown = moderation.shops[shop.id];
    const settle = (id: string, down: TakeDown | undefined, flags: Flag[], fingerprint: string, live: boolean, whole = fingerprint) => {
      const editedSince = down !== undefined && down.fingerprint !== whole;
      return {
        id,
        flags,
        fingerprint,
        takenDown: down ? { reason: down.reason, at: down.at } : null,
        editedSince,
        whole,
        live,
        needsReview: editedSince || (live && flags.length > 0 && moderation.approved[id]?.fingerprint !== fingerprint),
      };
    };

    const checked = products.map((product) => {
      const down = moderation.products[product.id];
      const flags = checkProduct(product, shop);
      return {
        kind: "product" as const,
        title: product.name,
        image: product.images[0] ?? null,
        product,
        shop,
        ...settle(product.id, down, flags, productFingerprint(product, flags), product.is_active && !down && !shopDown),
      };
    });

    const shopFlags = checkShop(shop, everyShop);
    const fingerprint = shopFingerprint(shop, shopFlags);
    const whole = hash([fingerprint, ...checked.map((p) => `${p.id}:${p.fingerprint}`).sort()]);
    return {
      kind: "shop" as const,
      title: shop.name,
      image: shop.logo ?? null,
      shop,
      workspace,
      ...settle(shop.id, shopDown, shopFlags, fingerprint, !shopDown, whole),
      products: checked,
    };
  });
}

/** What needs a person: likely rule-breakers first, then the newest. */
export function reviewQueue(shops: CheckedShop[]): (CheckedShop | CheckedProduct)[] {
  const urgent = (c: Checked) => (c.flags.some((f) => f.level === "high") ? 0 : 1);
  const when = (c: CheckedShop | CheckedProduct) => (c.kind === "product" ? c.product.updated_at : c.shop.created_at);
  return shops
    .flatMap((s) => [s, ...s.products])
    .filter((c) => c.needsReview)
    .sort((a, b) => urgent(a) - urgent(b) || when(b).localeCompare(when(a)));
}

/** Every photo that goes down with a shop or a product. */
export function photosOf(item: CheckedShop | CheckedProduct): string[] {
  if (item.kind === "product") return item.product.images;
  return [...(item.shop.logo ? [item.shop.logo] : []), ...item.products.flatMap((p) => p.product.images)];
}
