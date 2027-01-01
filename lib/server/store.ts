import { cache } from "react";
import { diffDb } from "../audit";
import type { Moderation, ShopRecord } from "../moderation";
import type { Db, Product, PublicShop, Shop } from "../types";
import { appendAudit } from "./audit-log";
import { query, tx } from "./db/client";
import { findShop, loadAllShops, loadShop, saveShop } from "./db/shops";
import { uuidv7 } from "./ids";
import { forgetPhotoCopies } from "./media-storage";
import { readModeration } from "./moderation-store";
import { currentSeller, SignedOutError } from "./seller-session";

export { uuidv7 };

/**
 * What the screens read and write, for whichever seller this browser is signed in as. The
 * rows themselves are lib/server/db/shops.ts. GATE: IDEA-WP-22-19
 *
 * cache(): a layout, a page and its link preview each ask for the shop, and share one read.
 * It lasts for that one page view and does nothing in an action, so nobody sees an old price.
 */

/** The signed-in seller's id; throws when signed out. Every write starts here. */
export async function sellerForWrite(): Promise<string> {
  const seller = await currentSeller();
  if (!seller) throw new SignedOutError();
  return seller.id;
}

const EMPTY: Db = { version: 1, shop: null, products: [] };

async function readDb(): Promise<Db> {
  const seller = await currentSeller();
  return seller ? loadShop(query, seller.id) : EMPTY;
}

/**
 * Every change a seller makes goes through here, so this is also where it is recorded:
 * the shop before and after are compared and each difference becomes a line in the
 * activity log, saved together with the change or not at all. The seller's row is locked
 * first, so two taps never overwrite each other. GATE: IDEA-WP-22-18
 */
export async function mutate<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  const sellerId = await sellerForWrite();
  let gone: string[] = [];
  const result = await tx(async (q) => {
    await q("SELECT id FROM sellers WHERE id = $1 FOR UPDATE", [sellerId]);
    const db = await loadShop(q, sellerId);
    const before = structuredClone(db);
    const result = await fn(db);
    await saveShop(q, sellerId, before, db);
    await appendAudit(q, diffDb(before, db).map((e) => ({ ...e, actor: "seller", workspace: sellerId })));
    const kept = new Set(photosIn(db));
    gone = photosIn(before).filter((name) => !kept.has(name));
    return result;
  });
  await forgetPhotoCopies(gone); // /media no longer gives them out
  return result;
}

const photosIn = (db: Db) => [...(db.shop?.logo ? [db.shop.logo] : []), ...db.products.flatMap((p) => p.images)];

/* ---------- usernames ---------- */

/** Whether another shop has this username, or had it: old names stay reserved so old links keep working. */
export async function slugTaken(slug: string, exceptSeller: string): Promise<boolean> {
  const rows = await query(
    "SELECT 1 FROM shop_slugs u JOIN shops s ON s.id = u.shop_id WHERE u.slug = $1 AND s.seller_id <> $2",
    [slug, exceptSeller],
  );
  return rows.length > 0;
}

/** The names in use that start like this one, to find the next free number for it. */
export async function slugsLike(base: string): Promise<string[]> {
  const rows = await query<{ slug: string }>("SELECT slug FROM shop_slugs WHERE slug = $1 OR starts_with(slug, $1 || '-')", [base]);
  return rows.map((r) => r.slug);
}

/* ---------- reads ---------- */

export async function getShop(): Promise<Shop | null> {
  return (await readDb()).shop;
}

/** What Katalog has taken off the site, for the seller to see why. GATE: IDEA-WP-22-18 */
export type TakenDown = { shop: string | null; products: Record<string, string> };

export type ShopData = { shop: Shop; products: Product[]; takenDown: TakenDown };

/** Everything the seller screens need in one read. null until the shop is set up. */
export const getShopData = cache(async (): Promise<ShopData | null> => {
  const db = await readDb();
  if (!db.shop) return null;
  const moderation = await readModeration(idsOf(db.shop, db.products));
  const products = [...db.products].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return {
    shop: db.shop,
    products,
    takenDown: {
      shop: moderation.shops[db.shop.id]?.reason ?? null,
      products: Object.fromEntries(
        products.flatMap((p) => (moderation.products[p.id] ? [[p.id, moderation.products[p.id].reason]] : [])),
      ),
    },
  };
});

/**
 * What a customer may see: the shop and its live products only, less anything Katalog has
 * taken down. The shop is copied field by field: all of it ends up in the customer's browser.
 */
function publicView({ shop, products }: { shop: Shop; products: Product[] }, moderation: Moderation) {
  if (moderation.shops[shop.id]) return null;
  const { id, name, slug, code, phone, tagline, location, logo, sections } = shop;
  const open: PublicShop = { id, name, slug, code, phone, tagline, location, logo, sections };
  return {
    shop: open,
    products: products
      .filter((p) => p.is_active && !moderation.products[p.id])
      .sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

const idsOf = (shop: Shop, products: Product[]) => [shop.id, ...products.map((p) => p.id)];

/** By its username now, or an old one, whose pages forward to the new. */
export const getPublicShop = cache(async (slug: string): Promise<{ shop: PublicShop; products: Product[] } | null> => {
  const db = await findShop(query, slug.toLowerCase());
  return db && publicView(db, await readModeration(idsOf(db.shop, db.products)));
});

/** Every shop on the site, for the admin screens only. It does no checking: call it behind requireAdmin. */
export async function readAllShops(): Promise<ShopRecord[]> {
  return (await loadAllShops(query)).map(({ sellerId, ...rest }) => ({ workspace: sellerId, ...rest }));
}

/** On a product or a profile now. Anything else in the bucket was replaced, deleted or never used. */
export async function isPhotoInUse(name: string): Promise<boolean> {
  const [row] = await query<{ used: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM product_images WHERE storage_key = $1) OR EXISTS (SELECT 1 FROM shops WHERE logo = $1) AS used",
    [name],
  );
  return row.used;
}

/** True when this photo belongs to the shop this browser is signed in to. */
export async function ownsPhoto(name: string): Promise<boolean> {
  const db = await readDb();
  return db.shop?.logo === name || db.products.some((p) => p.images.includes(name));
}
