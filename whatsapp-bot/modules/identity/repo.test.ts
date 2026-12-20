/** Identity repository on PGlite - customers get-or-create (§6.8.1 step 9), sellers by number (§8.2). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { dbNow } from '@katalog/platform';
import { findActiveSeller, findShopOwnerWaId, getOrCreateCustomer, isActiveSellerOf, optInCustomer, optOutCustomer } from '@katalog/identity';

let t: TestDb;
beforeAll(async () => {
  t = await createTestDb({ seed: true });
});
afterAll(async () => t?.close());


describe('getOrCreateCustomer', () => {
  it('finds the seeded customer by number and does not create a second row', async () => {
    const c = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348031234567', bsuid: null }, { profileName: 'Tunde A.', now: await dbNow(tx) }));
    expect(c.created).toBe(false);
    expect(c.waId).toBe('2348031234567');
    expect(c.profileName).toBe('Tunde A.');
    const rows = await t.db.selectFrom('customers').select('id').where('wa_id', '=', '2348031234567').execute();
    expect(rows).toHaveLength(1);
  });

  it('creates an unknown number once; a second call returns the same row', async () => {
    const p = { waId: '2348051112222', bsuid: null };
    const a = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, p, { profileName: 'Ada', now: await dbNow(tx) }));
    const b = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, p, { profileName: null, now: await dbNow(tx) }));
    expect(a.created).toBe(true);
    expect(b.created).toBe(false);
    expect(b.id).toBe(a.id);
    expect(b.profileName).toBe('Ada'); // a missing profile name never wipes the stored one
  });

  it('links a BSUID to the existing wa_id row and later finds it by BSUID alone (F28)', async () => {
    const a = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348052223333', bsuid: null }, { now: await dbNow(tx) }));
    const b = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348052223333', bsuid: 'NG.bsuid.001' }, { now: await dbNow(tx) }));
    const c = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: null, bsuid: 'NG.bsuid.001' }, { now: await dbNow(tx) }));
    expect(b.id).toBe(a.id);
    expect(c.id).toBe(a.id);
    expect(c.bsuid).toBe('NG.bsuid.001');
  });

  it('concurrent first contacts from one new number create exactly one row', async () => {
    const p = { waId: '2348053334444', bsuid: null };
    const all = await Promise.all(Array.from({ length: 5 }, () => t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, p, { now: await dbNow(tx) }))));
    expect(new Set(all.map((c) => c.id)).size).toBe(1);
    const rows = await t.db.selectFrom('customers').select('id').where('wa_id', '=', p.waId).execute();
    expect(rows).toHaveLength(1);
  });

  it('opt-out and opt-in are recorded (§8.6 STOP / START)', async () => {
    const c = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348039876543', bsuid: null }, { now: await dbNow(tx) }));
    await t.db.transaction().execute(async (tx) => optOutCustomer(tx, c.id, await dbNow(tx)));
    const out = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348039876543', bsuid: null }, { now: await dbNow(tx) }));
    expect(out.optedOutAt).toBeInstanceOf(Date);
    await t.db.transaction().execute(async (tx) => optInCustomer(tx, c.id));
    const back = await t.db.transaction().execute(async (tx) => getOrCreateCustomer(tx, { waId: '2348039876543', bsuid: null }, { now: await dbNow(tx) }));
    expect(back.optedOutAt).toBeNull();
  });
});

describe('sellers', () => {
  it('finds the active seller and their shop by number', async () => {
    const s = await t.db.transaction().execute((tx) => findActiveSeller(tx, { waId: '2348030000001', bsuid: null }));
    expect(s).toMatchObject({ waId: '2348030000001', role: 'owner', shopId: t.seeded!.shops.AMK! });
    const mtk = await t.db.transaction().execute((tx) => findActiveSeller(tx, { waId: '2348030000002', bsuid: null }));
    expect(mtk?.shopId).toBe(t.seeded!.shops.MTK!);
  });

  it('a customer number is not a seller', async () => {
    expect(await t.db.transaction().execute((tx) => findActiveSeller(tx, { waId: '2348031234567', bsuid: null }))).toBeNull();
    expect(await t.db.transaction().execute((tx) => findActiveSeller(tx, { waId: null, bsuid: null }))).toBeNull();
  });

  it('isActiveSellerOf takes shopId first and checks the shop (§13.6 rule 3)', async () => {
    const amk = t.seeded!.shops.AMK!;
    const mtk = t.seeded!.shops.MTK!;
    expect(await t.db.transaction().execute((tx) => isActiveSellerOf(tx, amk, { waId: '2348030000001', bsuid: null }))).toBe(true);
    expect(await t.db.transaction().execute((tx) => isActiveSellerOf(tx, mtk, { waId: '2348030000001', bsuid: null }))).toBe(false);
    expect(await t.db.transaction().execute((tx) => findShopOwnerWaId(tx, amk))).toBe('2348030000001');
  });
});
