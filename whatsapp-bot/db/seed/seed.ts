/**
 * Dev seed (KATALOG.md §13.4 step 6). Idempotent: running it twice changes nothing.
 * Dev data only - it writes several modules' tables directly, which application code must never do
 * (§13.3 rule 2). Seller PINs are left unset (pin_hash NULL); WP-06 owns PIN setup.
 */
import { startingPolicyTier } from '@katalog/catalog';
import { newId, toJsonb, type Db } from '@katalog/platform';
import { SEED_CUSTOMERS, SEED_SHOPS, type SeedShop } from './data.js';

export interface SeedOptions {
  /** phone_number_id of the Model A Katalog number serving the seed shops. */
  phoneNumberId: string;
}

export interface SeedResult {
  shops: Record<string, string>; // short_code -> shop id
  customers: Record<string, string>; // wa_id -> customer id
}

async function seedShop(tx: Db, s: SeedShop, phoneNumberId: string): Promise<string> {
  await tx
    .insertInto('shops')
    .values({
      id: newId(),
      slug: s.slug,
      short_code: s.shortCode,
      name: s.name,
      status: 'active',
      deployment_model: 'A_shared_number',
      wa_phone_number_id: phoneNumberId,
      category: s.category,
      policy_tier: startingPolicyTier(s.category), // D-26
      delivery_options: toJsonb(s.deliveryOptions),
      next_product_seq: s.products.length + 1,
    })
    .onConflict((oc) => oc.column('slug').doNothing())
    .execute();
  const shop = await tx.selectFrom('shops').select('id').where('slug', '=', s.slug).executeTakeFirstOrThrow();

  await tx
    .insertInto('sellers')
    .values({ id: newId(), shop_id: shop.id, wa_id: s.seller.waId, display_name: s.seller.displayName, role: 'owner' })
    .onConflict((oc) => oc.columns(['shop_id', 'wa_id']).doNothing())
    .execute();

  for (const p of s.products) {
    await tx
      .insertInto('products')
      .values({
        id: newId(),
        shop_id: shop.id,
        code: p.code,
        name: p.name,
        description: p.description ?? null,
        base_price_kobo: p.basePriceKobo,
        status: 'active',
      })
      .onConflict((oc) => oc.columns(['shop_id', 'code']).doNothing())
      .execute();
    const product = await tx
      .selectFrom('products')
      .select('id')
      .where('shop_id', '=', shop.id)
      .where('code', '=', p.code)
      .executeTakeFirstOrThrow();
    for (const [i, v] of p.variants.entries()) {
      await tx
        .insertInto('variants')
        .values({
          id: newId(),
          shop_id: shop.id,
          product_id: product.id,
          code: v.code,
          label: v.label,
          options: toJsonb(v.options),
          track_inventory: true,
          stock_on_hand: v.stock,
          available: v.stock,
          position: i,
        })
        .onConflict((oc) => oc.columns(['product_id', 'code']).doNothing())
        .execute();
    }
  }
  return shop.id;
}

export async function seed(db: Db, opts: SeedOptions): Promise<SeedResult> {
  return db.transaction().execute(async (tx) => {
    const result: SeedResult = { shops: {}, customers: {} };
    for (const s of SEED_SHOPS) result.shops[s.shortCode] = await seedShop(tx, s, opts.phoneNumberId);
    for (const c of SEED_CUSTOMERS) {
      await tx
        .insertInto('customers')
        .values({ id: newId(), wa_id: c.waId, profile_name: c.profileName, saved_name: c.savedName, saved_area: c.savedArea })
        .onConflict((oc) => oc.column('wa_id').doNothing())
        .execute();
      const row = await tx.selectFrom('customers').select('id').where('wa_id', '=', c.waId).executeTakeFirstOrThrow();
      result.customers[c.waId] = row.id;
    }
    return result;
  });
}

export { SEED_CUSTOMERS, SEED_SHOPS } from './data.js';
