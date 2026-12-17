/**
 * §13.6 rule 9: the outbox row is written in the same transaction as the change and rolled back with it.
 * Also exercises setShopScope (RLS GUC) and advisoryXactLock inside a transaction.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import { advisoryXactLock, emitEvent, setShopScope } from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';

describe('outbox (§6.9, §13.6 rule 9)', () => {
  let t: TestDb;
  let shopId: string;
  let productId: string;
  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    shopId = t.seeded!.shops.AMK!;
    const p = await t.db.selectFrom('products').select('id').where('shop_id', '=', shopId).where('code', '=', 'P12').executeTakeFirstOrThrow();
    productId = p.id;
  });
  afterAll(async () => t?.close());

  const eventsFor = (id: string) => t.db.selectFrom('events').selectAll().where('aggregate_id', '=', id).execute();

  it('commits the event together with the change', async () => {
    const { eventId, seq } = await t.db.transaction().execute(async (tx) => {
      await setShopScope(tx, shopId);
      await advisoryXactLock(tx, `product:${productId}`);
      await tx.updateTable('products').set({ base_price_kobo: 1_400_000 }).where('shop_id', '=', shopId).where('id', '=', productId).execute();
      return emitEvent(tx, { type: 'product.updated', shopId, aggregateType: 'product', aggregateId: productId, payload: { code: 'P12', base_price_kobo: 1_400_000 } });
    });
    const rows = await eventsFor(productId);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ event_id: eventId, id: seq, type: 'product.updated', shop_id: shopId, published_at: null, attempts: 0 });
    expect(rows[0]!.payload).toEqual({ code: 'P12', base_price_kobo: 1_400_000 });
    const p = await t.db.selectFrom('products').select('base_price_kobo').where('id', '=', productId).executeTakeFirstOrThrow();
    expect(p.base_price_kobo).toBe(1_400_000);
  });

  it('rolls the event back with the change', async () => {
    const before = await eventsFor(productId);
    await expect(
      t.db.transaction().execute(async (tx) => {
        await tx.updateTable('products').set({ base_price_kobo: 1_300_000 }).where('shop_id', '=', shopId).where('id', '=', productId).execute();
        await emitEvent(tx, { type: 'product.updated', shopId, aggregateType: 'product', aggregateId: productId, payload: { base_price_kobo: 1_300_000 } });
        throw new Error('handler failed after writing');
      }),
    ).rejects.toThrow('handler failed after writing');
    expect(await eventsFor(productId)).toHaveLength(before.length);
    const p = await t.db.selectFrom('products').select('base_price_kobo').where('id', '=', productId).executeTakeFirstOrThrow();
    expect(p.base_price_kobo).toBe(1_400_000);
  });

  it('refuses event types outside the naming contract', async () => {
    await expect(
      t.db.transaction().execute((tx) =>
        emitEvent(tx, { type: 'message.failed' as never, shopId, aggregateType: 'product', aggregateId: productId, payload: {} }),
      ),
    ).rejects.toThrow(/naming contract/);
  });

  it('events ids are monotonic for relay ordering', async () => {
    const seqs = await t.db.transaction().execute(async (tx) => {
      const a = await emitEvent(tx, { type: 'inventory.low', shopId, aggregateType: 'variant', aggregateId: productId, payload: {} });
      const b = await emitEvent(tx, { type: 'inventory.low', shopId, aggregateType: 'variant', aggregateId: productId, payload: {} });
      return [a.seq, b.seq];
    });
    expect(seqs[1]!).toBeGreaterThan(seqs[0]!);
  });

  it('SET LOCAL app.shop_id is scoped to the transaction', async () => {
    const inside = await t.db.transaction().execute(async (tx) => {
      await setShopScope(tx, shopId);
      return (await sql<{ v: string }>`select current_setting('app.shop_id', true) as v`.execute(tx)).rows[0]!.v;
    });
    expect(inside).toBe(shopId);
    const after = (await sql<{ v: string | null }>`select current_setting('app.shop_id', true) as v`.execute(t.db)).rows[0]!.v;
    expect(after === null || after === '').toBe(true);
  });
});
