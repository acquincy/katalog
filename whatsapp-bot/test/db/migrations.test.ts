/**
 * Migrations apply cleanly to PGlite; names match §7.2 exactly; migrator is forward-only.
 * 0002 adds the D-26 shops.category CHECK.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import { checksumOf, isUuidV7, migrate, MigrationError, readMigrations, TENANT_TABLES } from '@katalog/platform';
import { SHOP_CATEGORY_CODES } from '@katalog/catalog';
import { createTestDb, type TestDb } from '@katalog/test-helpers';

// §0.9 naming contract, tables in §7.2.
const SPEC_TABLES = [
  'shops', 'sellers', 'products', 'variants', 'product_images', 'customers', 'carts', 'cart_items', 'orders',
  'order_items', 'inventory_reservations', 'virtual_accounts', 'payments', 'payouts', 'conversations',
  'inbound_messages', 'outbound_messages', 'message_templates', 'status_posts', 'events', 'audit_log',
].sort();

describe('migrator on an empty cluster', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb({ migrated: false });
  });
  afterAll(async () => t?.close());

  it('applies every migration once, then is a no-op', async () => {
    const files = await readMigrations();
    expect(files.map((f) => f.version)[0]).toBe('0001_init');
    const first = await migrate(t.db);
    expect(first.applied).toEqual(files.map((f) => f.version));
    const second = await migrate(t.db);
    expect(second.applied).toEqual([]);
    expect(second.alreadyApplied).toEqual(files.map((f) => f.version));
  });

  it('refuses an applied migration whose content changed (forward-only, §13.8)', async () => {
    const files = await readMigrations();
    const tampered = files.map((f, i) => (i === 0 ? { ...f, sql: f.sql + '\n-- edit', checksum: checksumOf(f.sql + '\n-- edit') } : f));
    await expect(migrate(t.db, { files: tampered })).rejects.toBeInstanceOf(MigrationError);
  });

  it('a failing migration rolls back entirely and is not recorded', async () => {
    const bad = { version: '9999_bad', sql: 'create table bad_one (id int); select * from no_such_table;', checksum: 'x' };
    await expect(migrate(t.db, { files: [...(await readMigrations()), bad] })).rejects.toThrow();
    const tables = await sql<{ n: number }>`select count(*)::int as n from pg_tables where tablename = 'bad_one'`.execute(t.db);
    expect(tables.rows[0]!.n).toBe(0);
    const rec = await t.db.selectFrom('schema_migrations').select('version').where('version', '=', '9999_bad').execute();
    expect(rec).toEqual([]);
  });

  it('normalises CRLF so Windows checkouts keep the same checksum', () => {
    expect(checksumOf('a\r\nb\r\n')).toBe(checksumOf('a\nb\n'));
  });
});

describe('schema 0001 (§7.2)', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb();
  });
  afterAll(async () => t?.close());

  it('has exactly the naming-contract tables (+ schema_migrations)', async () => {
    const r = await sql<{ tablename: string }>`select tablename from pg_tables where schemaname = 'public' order by 1`.execute(t.db);
    expect(r.rows.map((x) => x.tablename).filter((n) => n !== 'schema_migrations')).toEqual(SPEC_TABLES);
  });

  it('enums carry exactly the naming-contract values', async () => {
    const r = await sql<{ typname: string; labels: string[] }>`
      select t.typname, array_agg(e.enumlabel order by e.enumsortorder) as labels
      from pg_type t join pg_enum e on e.enumtypid = t.oid group by t.typname`.execute(t.db);
    const enums = Object.fromEntries(r.rows.map((x) => [x.typname, x.labels]));
    expect(enums.order_status).toEqual(['draft', 'pending_confirmation', 'confirmed', 'awaiting_payment', 'paid', 'out_for_delivery', 'delivered', 'declined', 'expired', 'cancelled', 'refunded']);
    expect(enums.payment_status).toEqual(['pending', 'successful', 'failed', 'reversed']);
    expect(enums.customer_state).toEqual(['IDLE', 'VIEWING_PRODUCT', 'CHOOSING_VARIANT', 'CHOOSING_QTY', 'CART', 'CHECKOUT_FORM', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT']);
    expect(enums.seller_state).toEqual(['ONBOARDING_NAME', 'ONBOARDING_PIN', 'IDLE', 'ADDING_PRODUCT', 'CONFIRMING_PRODUCT', 'EDITING_PRODUCT']);
    expect(enums.deployment_model).toEqual(['A_shared_number', 'B_own_number']);
    expect(enums.shop_status).toEqual(['onboarding', 'active', 'paused', 'suspended', 'dormant', 'closed']);
  });

  it('money columns are bigint *_kobo; phone columns are text', async () => {
    const r = await sql<{ table_name: string; column_name: string; data_type: string }>`
      select table_name, column_name, data_type from information_schema.columns
      where table_schema = 'public' and column_name like '%kobo'`.execute(t.db);
    expect(r.rows.length).toBeGreaterThanOrEqual(15);
    for (const c of r.rows) expect([c.table_name, c.column_name, c.data_type]).toEqual([c.table_name, c.column_name, 'bigint']);
    const phones = await sql<{ data_type: string }>`
      select data_type from information_schema.columns where table_schema='public' and column_name in ('wa_id','to_wa_id','from_wa_id')`.execute(t.db);
    expect(new Set(phones.rows.map((p) => p.data_type))).toEqual(new Set(['text']));
  });

  it('spot-checks columns that the spec added during editing (§7.2 note)', async () => {
    const r = await sql<{ c: string }>`
      select table_name || '.' || column_name as c from information_schema.columns where table_schema = 'public'`.execute(t.db);
    const cols = new Set(r.rows.map((x) => x.c));
    for (const c of [
      'shops.plan', 'shops.fee_bearer', 'shops.away_until', 'shops.feature_flags', 'customers.opted_out_shop_ids',
      'orders.flags', 'orders.total_kobo', 'payments.verified_at', 'outbound_messages.trace_id', 'status_posts.link_clicks',
      'events.event_id', 'inbound_messages.wa_message_id', 'outbound_messages.idempotency_key', 'orders.idempotency_key',
    ]) expect(cols.has(c), c).toBe(true);
  });

  it('row-level security is enabled on every tenant table (§7.2, §13.6 rule 8)', async () => {
    const r = await sql<{ relname: string; relrowsecurity: boolean }>`
      select relname, relrowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`.execute(t.db);
    const rls = Object.fromEntries(r.rows.map((x) => [x.relname, x.relrowsecurity]));
    for (const tbl of TENANT_TABLES) expect(rls[tbl], tbl).toBe(true);
    expect(rls.customers).toBe(false); // global (D-25)
    const pol = await sql<{ n: number }>`select count(*)::int as n from pg_policies where policyname = 'tenant_isolation'`.execute(t.db);
    expect(pol.rows[0]!.n).toBe(TENANT_TABLES.length);
  });

  it('uuidv7() column defaults produce version-7 ids', async () => {
    const row = await t.db
      .insertInto('customers')
      .values({ wa_id: '2348031112222' })
      .returning('id')
      .executeTakeFirstOrThrow();
    expect(isUuidV7(row.id)).toBe(true);
  });

  it('constraints enforce E.164-without-plus phones and positive kobo', async () => {
    await expect(t.db.insertInto('customers').values({ wa_id: '+2348031234567' }).execute()).rejects.toThrow();
    await expect(t.db.insertInto('customers').values({ wa_id: '08031234567' }).execute()).rejects.toThrow();
    await expect(
      sql`insert into shops (slug, short_code, name, category) values ('Bad Slug', 'AMK', 'X', 'fashion')`.execute(t.db),
    ).rejects.toThrow();
  });

  it('shops.category accepts exactly the D-26 codes (0002)', async () => {
    const files = await readMigrations();
    expect(files.map((f) => f.version)).toContain('0002_shop_category_check');
    const def = await sql<{ def: string }>`
      select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'shops_category_check'`.execute(t.db);
    const inList = [...def.rows[0]!.def.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(inList).toEqual([...SHOP_CATEGORY_CODES]);
    for (const [i, category] of ['fashion', 'food_cooked', 'hair', 'other'].entries()) {
      await sql`insert into shops (slug, short_code, name, category) values (${`cat-ok-${i}`}, ${`CAT${i}`}, 'Cat Shop', ${category})`.execute(t.db);
    }
    for (const category of ['food', 'Fashion', 'wigs', '']) {
      await expect(
        sql`insert into shops (slug, short_code, name, category) values ('cat-bad', 'CATX', 'Cat Shop', ${category})`.execute(t.db),
      ).rejects.toThrow();
    }
  });

  it('events.type CHECK accepts only naming-contract event types', async () => {
    await expect(
      sql`insert into events (type, aggregate_type, aggregate_id, payload) values ('message.failed', 'order', ${'01a283ed-9e1e-7000-851c-5f8ea915bed2'}, '{}')`.execute(t.db),
    ).rejects.toThrow();
  });

  it('roles exist and audit_log is append-only for katalog_app', async () => {
    const roles = await sql<{ rolname: string }>`select rolname from pg_roles where rolname like 'katalog_%' order by 1`.execute(t.db);
    expect(roles.rows.map((r) => r.rolname)).toEqual(['katalog_app', 'katalog_system']);
    const priv = await sql<{ upd: boolean; del: boolean }>`
      select has_table_privilege('katalog_app', 'audit_log', 'UPDATE') as upd, has_table_privilege('katalog_app', 'audit_log', 'DELETE') as del`.execute(t.db);
    expect(priv.rows[0]).toEqual({ upd: false, del: false });
  });
});
