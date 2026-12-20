import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { formatNaira, kobo, TEST_ENV } from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { seed } from '../../db/seed/seed.js';

describe('dev seed (§13.4 step 6, §0.5)', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb({ seed: true });
  });
  afterAll(async () => t?.close());

  it('creates Amaka Styles (AMK) and Mama Tobi\'s Kitchen (MTK) with their sellers', async () => {
    const shops = await t.db.selectFrom('shops').select(['slug', 'short_code', 'name', 'status', 'deployment_model', 'next_product_seq']).orderBy('short_code').execute();
    expect(shops).toEqual([
      { slug: 'amaka-styles', short_code: 'AMK', name: 'Amaka Styles', status: 'active', deployment_model: 'A_shared_number', next_product_seq: 13 },
      { slug: 'mama-tobis-kitchen', short_code: 'MTK', name: "Mama Tobi's Kitchen", status: 'active', deployment_model: 'A_shared_number', next_product_seq: 4 },
    ]);
    const sellers = await t.db.selectFrom('sellers').innerJoin('shops', 'shops.id', 'sellers.shop_id').select(['shops.short_code', 'sellers.wa_id', 'sellers.role']).orderBy('shops.short_code').execute();
    expect(sellers).toEqual([
      { short_code: 'AMK', wa_id: '2348030000001', role: 'owner' },
      { short_code: 'MTK', wa_id: '2348030000002', role: 'owner' },
    ]);
  });

  it('AMK has P1..P12, including P12 Ankara Gown ₦15,000 (S/M/L) and P11 Head Wrap ₦5,000', async () => {
    const amk = t.seeded!.shops.AMK!;
    const products = await t.db.selectFrom('products').select(['code', 'name', 'base_price_kobo']).where('shop_id', '=', amk).execute();
    expect(products.map((p) => p.code).sort()).toEqual(Array.from({ length: 12 }, (_, i) => `P${i + 1}`).sort());
    const p12 = products.find((p) => p.code === 'P12')!;
    expect(p12.name).toBe('Ankara Gown');
    expect(p12.base_price_kobo).toBe(1_500_000);
    expect(formatNaira(kobo(p12.base_price_kobo))).toBe('₦15,000');
    const p11 = products.find((p) => p.code === 'P11')!;
    expect([p11.name, p11.base_price_kobo]).toEqual(['Head Wrap', 500_000]);

    const variants = await t.db
      .selectFrom('variants')
      .innerJoin('products', 'products.id', 'variants.product_id')
      .select(['variants.code', 'variants.label', 'variants.available', 'variants.stock_on_hand'])
      .where('variants.shop_id', '=', amk)
      .where('products.code', '=', 'P12')
      .orderBy('variants.position')
      .execute();
    expect(variants.map((v) => [v.code, v.label])).toEqual([['V1', 'S'], ['V2', 'M'], ['V3', 'L']]);
    for (const v of variants) expect(v.available).toBe(v.stock_on_hand);
  });

  it('delivery options are kobo integers', async () => {
    const shop = await t.db.selectFrom('shops').select('delivery_options').where('short_code', '=', 'AMK').executeTakeFirstOrThrow();
    expect(shop.delivery_options).toEqual([
      { id: 'pickup', label: 'Pickup (Yaba)', fee_kobo: 0 },
      { id: 'mainland', label: 'Lagos Mainland', fee_kobo: 250_000 },
    ]);
  });

  it('creates customers Tunde and Chioma (global, E.164 without plus)', async () => {
    const c = await t.db.selectFrom('customers').select(['wa_id', 'profile_name', 'saved_area']).orderBy('wa_id').execute();
    expect(c).toEqual([
      { wa_id: '2348031234567', profile_name: 'Tunde', saved_area: 'Yaba' },
      { wa_id: '2348039876543', profile_name: 'Chioma', saved_area: 'Lekki' },
    ]);
  });

  it('is idempotent', async () => {
    const again = await seed(t.db, { phoneNumberId: TEST_ENV.WA_PHONE_NUMBER_ID! });
    expect(again).toEqual(t.seeded);
    const n = await t.db.selectFrom('variants').select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow();
    // AMK: 8 sized products x 3 + 4 one-size = 28; MTK: 3 one-size
    expect(Number(n.n)).toBe(31);
  });
});
