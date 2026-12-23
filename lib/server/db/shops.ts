import type { Db, Product, Shop, Variant } from "../../types";
import type { Query } from "./client";

/**
 * Shops in the database. A shop is read whole, as the screens use it, and saved by comparing
 * it with how it was: only the rows that changed are written. GATE: IDEA-WP-22-19
 */

type ProductRow = Omit<Product, "images" | "variants"> & { images: string[] | null; variants: Variant[] | null };

type ShopRow = Omit<Shop, "former_slugs" | "created_at" | "shared_at"> & {
  seller_id: string;
  former_slugs: string[] | null;
  created_at: string | Date;
  shared_at: string | Date | null;
  products: ProductRow[] | null;
};

const iso = (value: string | Date) => new Date(value).toISOString();

const SELECT_SHOP = `
  SELECT s.id, s.seller_id, s.name, s.slug, s.short_code AS code, s.phone, s.tagline, s.location, s.logo,
         s.sections, s.shared_at, s.next_product_seq AS next_product_no, s.created_at,
         (SELECT json_agg(f.slug ORDER BY f.position) FROM shop_slugs f WHERE f.shop_id = s.id AND f.position > 0) AS former_slugs,
         (SELECT json_agg(json_build_object(
                   'id', p.id, 'shop_id', p.shop_id, 'code', p.code, 'name', p.name, 'description', p.description,
                   'price_kobo', p.base_price_kobo, 'compare_at_kobo', p.compare_at_kobo, 'category', p.category,
                   'stock', p.stock, 'is_active', p.is_active, 'created_at', p.created_at, 'updated_at', p.updated_at,
                   'images', (SELECT json_agg(i.storage_key ORDER BY i.position) FROM product_images i WHERE i.product_id = p.id),
                   'variants', (SELECT json_agg(json_build_object('id', v.id, 'code', v.code, 'name', v.label,
                                       'price_kobo', v.price_kobo, 'stock', v.stock) ORDER BY v.position)
                                  FROM variants v WHERE v.product_id = p.id)
                 ) ORDER BY p.created_at, p.id)
            FROM products p WHERE p.shop_id = s.id) AS products
    FROM shops s`;

function toDb(row: ShopRow): Db & { shop: Shop } {
  const { products, former_slugs, created_at, shared_at } = row;
  return {
    version: 1,
    shop: {
      id: row.id,
      name: row.name,
      slug: row.slug,
      code: row.code,
      phone: row.phone,
      tagline: row.tagline,
      location: row.location,
      logo: row.logo,
      sections: row.sections,
      next_product_no: row.next_product_no,
      former_slugs: former_slugs ?? [],
      shared_at: shared_at ? iso(shared_at) : null,
      created_at: iso(created_at),
    },
    products: (products ?? []).map((p) => ({
      ...p,
      images: p.images ?? [],
      variants: p.variants ?? [],
      created_at: iso(p.created_at),
      updated_at: iso(p.updated_at),
    })),
  };
}

export async function loadShop(q: Query, sellerId: string): Promise<Db> {
  const [row] = await q<ShopRow>(`${SELECT_SHOP} WHERE s.seller_id = $1`, [sellerId]);
  return row ? toDb(row) : { version: 1, shop: null, products: [] };
}

/** By its username now, or one it had before. */
export async function findShop(q: Query, slug: string): Promise<(Db & { shop: Shop }) | null> {
  const [row] = await q<ShopRow>(`${SELECT_SHOP} JOIN shop_slugs u ON u.shop_id = s.id WHERE u.slug = $1`, [slug]);
  return row ? toDb(row) : null;
}

export async function loadAllShops(q: Query): Promise<{ sellerId: string; shop: Shop; products: Product[] }[]> {
  const rows = await q<ShopRow>(`${SELECT_SHOP} ORDER BY s.created_at`);
  return rows.map((row) => {
    const { shop, products } = toDb(row);
    return { sellerId: row.seller_id, shop, products };
  });
}

/** Another shop took this username first. */
export class SlugTakenError extends Error {
  constructor(slug: string) {
    super(`@${slug} is taken`);
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export async function saveShop(q: Query, sellerId: string, before: Db, after: Db): Promise<void> {
  const shop = after.shop;
  if (!shop) {
    if (before.shop || after.products.length) throw new Error("a shop cannot be removed by an edit");
    return;
  }
  if (!same(before.shop, shop)) {
    await q(
      `INSERT INTO shops (id, seller_id, slug, short_code, name, phone, tagline, location, logo, sections, shared_at, next_product_seq, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13)
       ON CONFLICT (id) DO UPDATE SET slug = excluded.slug, short_code = excluded.short_code, name = excluded.name,
         phone = excluded.phone, tagline = excluded.tagline, location = excluded.location, logo = excluded.logo,
         sections = excluded.sections, shared_at = excluded.shared_at, next_product_seq = excluded.next_product_seq
       WHERE shops.seller_id = excluded.seller_id`,
      [shop.id, sellerId, shop.slug, shop.code, shop.name, shop.phone, shop.tagline, shop.location ?? "", shop.logo ?? null,
        JSON.stringify(shop.sections ?? []), shop.shared_at ?? null, shop.next_product_no, shop.created_at],
    );
    await saveSlugs(q, shop);
  }

  const old = new Map(before.products.map((p) => [p.id, p]));
  for (const product of after.products) {
    const was = old.get(product.id);
    old.delete(product.id);
    if (!was || !same(was, product)) await saveProductRow(q, shop.id, product, was);
  }
  if (old.size) await q("DELETE FROM products WHERE shop_id = $1 AND id = ANY($2::uuid[])", [shop.id, [...old.keys()]]);
}

async function saveSlugs(q: Query, shop: Shop): Promise<void> {
  const slugs = [...new Set([shop.slug, ...(shop.former_slugs ?? [])])];
  await q("DELETE FROM shop_slugs WHERE shop_id = $1 AND NOT (slug = ANY($2::text[]))", [shop.id, slugs]);
  for (const [position, slug] of slugs.entries()) {
    const saved = await q(
      `INSERT INTO shop_slugs (slug, shop_id, position) VALUES ($1,$2,$3)
       ON CONFLICT (slug) DO UPDATE SET position = excluded.position WHERE shop_slugs.shop_id = excluded.shop_id
       RETURNING slug`,
      [slug, shop.id, position],
    );
    if (saved.length === 0) throw new SlugTakenError(slug);
  }
}

async function saveProductRow(q: Query, shopId: string, p: Product, was: Product | undefined): Promise<void> {
  await q(
    `INSERT INTO products (id, shop_id, code, name, description, base_price_kobo, compare_at_kobo, category, stock, is_active, created_at, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, description = excluded.description,
       base_price_kobo = excluded.base_price_kobo, compare_at_kobo = excluded.compare_at_kobo, category = excluded.category,
       stock = excluded.stock, is_active = excluded.is_active, updated_at = excluded.updated_at
     WHERE products.shop_id = excluded.shop_id`,
    [p.id, shopId, p.code, p.name, p.description, p.price_kobo, p.compare_at_kobo ?? null, p.category ?? "", p.stock,
      p.is_active, p.created_at, p.updated_at],
  );
  if (!same(was?.variants ?? [], p.variants)) {
    await q("DELETE FROM variants WHERE product_id = $1", [p.id]);
    for (const [position, v] of p.variants.entries()) {
      await q(
        "INSERT INTO variants (id, shop_id, product_id, code, label, price_kobo, stock, position) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)",
        [v.id, shopId, p.id, v.code, v.name, v.price_kobo, v.stock, position],
      );
    }
  }
  if (!same(was?.images ?? [], p.images)) {
    await q("DELETE FROM product_images WHERE product_id = $1", [p.id]);
    for (const [position, key] of [...new Set(p.images)].entries()) {
      await q("INSERT INTO product_images (product_id, shop_id, storage_key, position) VALUES ($1,$2,$3,$4)", [p.id, shopId, key, position]);
    }
  }
}
