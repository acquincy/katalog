/**
 * Read-only catalogue lookups the conversation router needs before catalog's own work packages land
 * (KATALOG.md §8.1 "Resolution order" lines 2608-2613, §8.2 rule 1 line 2641, §8.5 `c.shop_browse`).
 *
 * Added by WP-04 (additive; catalog is owned by WP-06/07/09/18). Nothing here writes: only `catalog` writes
 * shops/products/variants (§13.3 rule 2). Tenant queries take `shopId` right after the executor (§13.6 rule 8).
 */
import { kobo, type DbExecutor, type Kobo, type ProductStatus, type ShopStatus, type Tx } from '@katalog/platform';

type Exec = Tx | DbExecutor;

export interface ShopSummary {
  id: string;
  shortCode: string;
  slug: string;
  name: string;
  status: ShopStatus;
  waPhoneNumberId: string | null;
  language: string;
}

export interface VariantSummary {
  id: string;
  code: string;
  label: string;
  priceKobo: Kobo;
  available: number;
  trackInventory: boolean;
  position: number;
}

export interface ProductSummary {
  id: string;
  shopId: string;
  code: string;
  name: string;
  status: ProductStatus;
  basePriceKobo: Kobo;
  variants: VariantSummary[];
  /** Media for the card header, when one exists (WP-08 fills product_images). */
  image: { waMediaId: string | null; storageKey: string } | null;
}

const SHOP_COLS = ['id', 'short_code', 'slug', 'name', 'status', 'wa_phone_number_id', 'language'] as const;
type ShopRow = { id: string; short_code: string; slug: string; name: string; status: ShopStatus; wa_phone_number_id: string | null; language: string };
const toShop = (r: ShopRow): ShopSummary => ({
  id: r.id,
  shortCode: r.short_code,
  slug: r.slug,
  name: r.name,
  status: r.status,
  waPhoneNumberId: r.wa_phone_number_id,
  language: r.language,
});

/** Shop by its short code (§8.1 resolution step 1: case-insensitive). Any status - the caller decides. */
export async function findShopByCode(db: Exec, shortCode: string): Promise<ShopSummary | null> {
  const r = await db.selectFrom('shops').select(SHOP_COLS).where('short_code', '=', shortCode.toUpperCase()).executeTakeFirst();
  return r ? toShop(r) : null;
}

export async function findShopById(db: Exec, shopId: string): Promise<ShopSummary | null> {
  const r = await db.selectFrom('shops').select(SHOP_COLS).where('id', '=', shopId).executeTakeFirst();
  return r ? toShop(r) : null;
}

/** Model B: the shop that owns a seller's own number (§8.1 "the shop is implied by phone_number_id"). */
export async function findShopByOwnNumber(db: Exec, phoneNumberId: string): Promise<ShopSummary | null> {
  const r = await db
    .selectFrom('shops')
    .select(SHOP_COLS)
    .where('wa_phone_number_id', '=', phoneNumberId)
    .where('deployment_model', '=', 'B_own_number')
    .executeTakeFirst();
  return r ? toShop(r) : null;
}

/** §8.2 rule 1: is this phone_number_id one of ours (a shop's number, Model A or B)? */
export async function isShopPhoneNumber(db: Exec, phoneNumberId: string): Promise<boolean> {
  const r = await db.selectFrom('shops').select('id').where('wa_phone_number_id', '=', phoneNumberId).limit(1).executeTakeFirst();
  return Boolean(r);
}

/** One product of a shop by code (`P12`), with its active variants in display order. */
export async function findProductByCode(db: Exec, shopId: string, code: string): Promise<ProductSummary | null> {
  const p = await db
    .selectFrom('products')
    .select(['id', 'shop_id', 'code', 'name', 'status', 'base_price_kobo'])
    .where('shop_id', '=', shopId)
    .where('code', '=', code.toUpperCase())
    .executeTakeFirst();
  if (!p) return null;
  const variants = await db
    .selectFrom('variants')
    .select(['id', 'code', 'label', 'price_kobo', 'available', 'track_inventory', 'position'])
    .where('shop_id', '=', shopId)
    .where('product_id', '=', p.id)
    .where('is_active', '=', true)
    .orderBy('position')
    .orderBy('code')
    .execute();
  const img = await db
    .selectFrom('product_images')
    .select(['wa_media_id', 'storage_key'])
    .where('shop_id', '=', shopId)
    .where('product_id', '=', p.id)
    .orderBy('position')
    .limit(1)
    .executeTakeFirst();
  return {
    id: p.id,
    shopId: p.shop_id,
    code: p.code,
    name: p.name,
    status: p.status,
    basePriceKobo: kobo(p.base_price_kobo),
    variants: variants.map((v) => ({
      id: v.id,
      code: v.code,
      label: v.label,
      priceKobo: kobo(v.price_kobo ?? p.base_price_kobo),
      available: v.available,
      trackInventory: v.track_inventory,
      position: v.position,
    })),
    image: img ? { waMediaId: img.wa_media_id, storageKey: img.storage_key } : null,
  };
}

export interface ProductListItem {
  code: string;
  name: string;
  basePriceKobo: Kobo;
  /** Variant labels ("S, M, L"), '' for single-variant products. */
  sizes: string;
}

/** A page of a shop's orderable products for `c.shop_browse` (newest first, like the §7.2 index). */
export async function listShopProducts(db: Exec, shopId: string, opts: { offset: number; limit: number }): Promise<{ items: ProductListItem[]; total: number }> {
  const totalRow = await db
    .selectFrom('products')
    .select((eb) => eb.fn.countAll<string>().as('n'))
    .where('shop_id', '=', shopId)
    .where('status', '=', 'active')
    .executeTakeFirst();
  const products = await db
    .selectFrom('products')
    .select(['id', 'code', 'name', 'base_price_kobo'])
    .where('shop_id', '=', shopId)
    .where('status', '=', 'active')
    .orderBy('updated_at', 'desc')
    .orderBy('id', 'desc')
    .offset(opts.offset)
    .limit(opts.limit)
    .execute();
  const ids = products.map((p) => p.id);
  const variants = ids.length
    ? await db
        .selectFrom('variants')
        .select(['product_id', 'label', 'position'])
        .where('shop_id', '=', shopId)
        .where('product_id', 'in', ids)
        .where('is_active', '=', true)
        .orderBy('position')
        .execute()
    : [];
  return {
    total: Number(totalRow?.n ?? 0),
    items: products.map((p) => {
      const labels = variants.filter((v) => v.product_id === p.id).map((v) => v.label);
      return { code: p.code, name: p.name, basePriceKobo: kobo(p.base_price_kobo), sizes: labels.length > 1 ? labels.join(', ') : '' };
    }),
  };
}

