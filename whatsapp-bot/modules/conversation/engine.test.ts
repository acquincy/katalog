/**
 * Conversation engine on PGlite (+ a real-Postgres variant that skips when unreachable):
 * ingress row -> inbound job -> lock -> route -> notify.send() in one transaction (§6.8.1, §6.9, §13.6 rule 6).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { FakeClock, InMemoryQueueSystem, InMemoryTokenBucket, createPgDb, migrate, silentLogger, testConfig, type Db, type QueueSystem } from '@katalog/platform';
import { createNotifier, RecordingTransport, setNotifier } from '@katalog/notify';
import { ingestWebhook } from '@katalog/wa';
import { createTestDb, tcpReachable, TEST_DATABASE_URL, type TestDb } from '@katalog/test-helpers';
import { configureConversation, handleInboundJob, type ConversationDeps } from '@katalog/conversation';
import { seed } from '../../db/seed/seed.js';

const config = testConfig({ WA_TRANSPORT: 'sim' });
const PNID = config.WA_PHONE_NUMBER_ID;

// --------------------------------------------------------------------------------- tiny Meta envelopes

let seq = 0;
const wamid = () => `wamid.ENG${Date.now()}${++seq}`;
type Msg = Record<string, unknown>;
const text = (from: string, body: string, opts: { id?: string; at?: Date } = {}): Msg => ({
  from,
  id: opts.id ?? wamid(),
  timestamp: String(Math.floor((opts.at ?? new Date()).getTime() / 1000)),
  type: 'text',
  text: { body },
});
const tap = (from: string, id: string, title: string): Msg => ({
  from,
  id: wamid(),
  timestamp: String(Math.floor(Date.now() / 1000)),
  context: { from: '15550000000', id: 'wamid.OUT' },
  type: 'interactive',
  interactive: { type: 'button_reply', button_reply: { id, title } },
});
const envelope = (from: string, messages: Msg[], phoneNumberId = PNID) => ({
  object: 'whatsapp_business_account',
  entry: [
    {
      id: config.WA_WABA_ID,
      changes: [
        {
          field: 'messages',
          value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '15550000000', phone_number_id: phoneNumberId }, contacts: [{ profile: { name: 'Sim' }, wa_id: from }], messages },
        },
      ],
    },
  ],
});

// ------------------------------------------------------------------------------------------ harness

/** The session payload a reply was sent with (notify stores it under `request`). */
interface Payload {
  kind?: string;
  body?: string;
  buttons?: Array<{ id: string; title: string }>;
  sections?: Array<{ rows: Array<{ id: string }> }>;
}
interface Reply {
  intent: string;
  idempotency_key: string;
  payload: Payload;
}

interface Harness {
  db: Db;
  queues: InMemoryQueueSystem;
  deps: ConversationDeps;
  /** Ingest (real WP-02 ingress) and run the inbound jobs it enqueued through the engine. */
  deliver(from: string, messages: Msg[], phoneNumberId?: string): Promise<string[]>;
  replies(to: string): Promise<Reply[]>;
  conv(waId: string): Promise<Record<string, unknown> | undefined>;
}

function harness(db: Db, extra: Partial<ConversationDeps> = {}): Harness {
  const clock = new FakeClock(new Date());
  const queues = new InMemoryQueueSystem(clock);
  const base = { config, db, queues: queues as QueueSystem, logger: silentLogger, clock };
  setNotifier(createNotifier({ ...base, transport: new RecordingTransport(), limiter: new InMemoryTokenBucket(clock), sleep: async (ms) => void clock.advance(ms) }));
  const deps: ConversationDeps = { ...base, ...extra };
  configureConversation(deps);
  return {
    db,
    queues,
    deps,
    async deliver(from, messages, phoneNumberId) {
      await ingestWebhook(base, envelope(from, messages, phoneNumberId));
      const ids = messages.map((m) => m.id as string);
      const rows = await db.selectFrom('inbound_messages').select(['id', 'wa_message_id']).where('wa_message_id', 'in', ids).execute();
      const outcomes: string[] = [];
      for (const id of ids) {
        const row = rows.find((r) => r.wa_message_id === id);
        if (!row) throw new Error(`ingress did not store ${id}`);
        outcomes.push((await handleInboundJob({ id: row.id }, { attemptsMade: 0, maxAttempts: 5 })).outcome);
      }
      return outcomes;
    },
    replies: (to) =>
      db
        .selectFrom('outbound_messages')
        .select(['intent', 'idempotency_key', 'payload'])
        .where('to_wa_id', '=', to)
        .orderBy('created_at')
        .orderBy('id')
        .execute()
        // notify stores { v, kind, request: <OutboundPayload>, ... }; tests look at the request we sent
        .then((rows) => rows.map((r) => ({ ...r, payload: ((r.payload as { request?: Payload }).request ?? {}) as Payload }))),
    conv: (waId) => db.selectFrom('conversations').selectAll().where('wa_id', '=', waId).where('phone_number_id', '=', PNID).executeTakeFirst() as Promise<Record<string, unknown> | undefined>,
  };
}

const buttonIds = (p: Payload): string[] => (p.buttons ?? []).map((b) => b.id);
const bodyOf = (p: Payload): string => p.body ?? '';

// --------------------------------------------------------------------------------------------- PGlite

describe('engine on PGlite (seeded)', () => {
  let t: TestDb;
  let h: Harness;
  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    h = harness(t.db);
  });
  afterAll(async () => {
    setNotifier(null);
    configureConversation(null);
    await t?.close();
  });

  it('"hi" from a brand-new number: welcome + main menu buttons, conversation row created, inbound marked done', async () => {
    const from = '2348061230001';
    const m = text(from, 'hi');
    expect(await h.deliver(from, [m])).toEqual(['handled']);
    const out = await h.replies(from);
    expect(out).toHaveLength(1);
    expect(out[0]!.intent).toBe('welcome');
    expect(out[0]!.idempotency_key).toBe(`${m.id}:welcome`);
    expect(buttonIds(out[0]!.payload)).toEqual(['nav:menu', 'nav:orders', 'nav:help']);
    const c = await h.conv(from);
    expect(c).toMatchObject({ customer_state: 'IDLE', active_persona: 'customer', entry_point: 'direct' });
    expect(new Date(c!.window_expires_at as Date).getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    const row = await t.db.selectFrom('inbound_messages').select(['status', 'processed_at']).where('wa_message_id', '=', m.id as string).executeTakeFirstOrThrow();
    expect(row.status).toBe('done');
    expect(row.processed_at).not.toBeNull();
    const cust = await t.db.selectFrom('customers').select('profile_name').where('wa_id', '=', from).executeTakeFirstOrThrow();
    expect(cust.profile_name).toBe('Sim');
  });

  it('the same wamid again (Meta retry / job retry) gets no second reply', async () => {
    const from = '2348061230002';
    const m = text(from, 'hi');
    await h.deliver(from, [m]);
    const row = await t.db.selectFrom('inbound_messages').select('id').where('wa_message_id', '=', m.id as string).executeTakeFirstOrThrow();
    expect((await handleInboundJob({ id: row.id }, { attemptsMade: 1, maxAttempts: 5 })).outcome).toBe('duplicate');
    await ingestWebhook(h.deps, envelope(from, [m])); // ingress dedupes too
    expect(await h.replies(from)).toHaveLength(1);
  });

  it('a deep link [AMK-P12.7Q] opens VIEWING_PRODUCT with the placeholder product card (TODO WP-11)', async () => {
    const from = '2348061230003';
    const m = text(from, 'Hi! I want Ankara Gown [AMK-P12.7Q]');
    expect(await h.deliver(from, [m])).toEqual(['handled']);
    const [card] = await h.replies(from);
    expect(card!.intent).toBe('product_card');
    expect(card!.idempotency_key).toBe(`${m.id}:product_card`); // §7.6 `wamid.X:product_card`
    expect(bodyOf(card!.payload)).toContain('*Ankara Gown* · ₦15,000');
    expect(bodyOf(card!.payload)).toContain('From *Amaka Styles* on Katalog');
    expect(buttonIds(card!.payload)).toEqual(['shop:browse:AMK', 'nav:menu']);
    const c = await h.conv(from);
    expect(c).toMatchObject({ customer_state: 'VIEWING_PRODUCT', current_shop_id: t.seeded!.shops.AMK, entry_point: 'status_link' });
    expect(c!.customer_ctx).toMatchObject({ product_ref: { shop: 'AMK', product: 'P12' }, src: '7Q' });
  });

  it('[AMK] lists the shop; tapping "More items" pages; tapping a row opens the product', async () => {
    const from = '2348061230004';
    await h.deliver(from, [text(from, '[AMK]')]);
    const [list] = await h.replies(from);
    expect(list!.intent).toBe('shop_browse');
    const rows = (list!.payload.sections ?? []).flatMap((s) => s.rows.map((r) => r.id));
    expect(rows).toHaveLength(10);
    expect(rows.at(-1)).toBe('shop:page:AMK:2');
    await h.deliver(from, [tap(from, 'shop:page:AMK:2', 'More items ▶')]);
    const page2 = (await h.replies(from))[1]!;
    const rows2 = (page2.payload.sections ?? []).flatMap((s) => s.rows.map((r) => r.id));
    expect(rows2.every((id) => id.startsWith('prd:view:AMK-'))).toBe(true);
    await h.deliver(from, [tap(from, rows2[0]!, 'x')]);
    expect((await h.replies(from))[2]!.intent).toBe('product_card');
    expect((await h.conv(from))!.customer_state).toBe('VIEWING_PRODUCT');
  });

  it('a stale tap gets the polite reply', async () => {
    const from = '2348061230005';
    await h.deliver(from, [tap(from, 'var:AMK-P99', 'M')]);
    const [r] = await h.replies(from);
    expect(r!.intent).toBe('stale_tap');
    expect(buttonIds(r!.payload)).toEqual(['nav:menu']);
  });

  it('the seller Amaka is asked once which mode; choosing seller gives the seller menu', async () => {
    const from = '2348030000001';
    await h.deliver(from, [text(from, 'hello')]);
    expect((await h.replies(from)).map((r) => r.intent)).toEqual(['persona_ask']);
    await h.deliver(from, [tap(from, 'sel:mode:seller', 'Manage my shop')]);
    await h.deliver(from, [text(from, 'hi')]);
    expect((await h.replies(from)).map((r) => r.intent)).toEqual(['persona_ask', 'seller_menu', 'seller_menu']);
    expect(await h.conv(from)).toMatchObject({ active_persona: 'seller', seller_state: 'IDLE' });
  });

  it('a message older than 24h is marked stale and not answered (§6.9)', async () => {
    const from = '2348061230006';
    const m = text(from, 'hi', { at: new Date(Date.now() - 25 * 3_600_000) });
    expect(await h.deliver(from, [m])).toEqual(['stale']);
    expect(await h.replies(from)).toEqual([]);
    const row = await t.db.selectFrom('inbound_messages').select('status').where('wa_message_id', '=', m.id as string).executeTakeFirstOrThrow();
    expect(row.status).toBe('stale');
  });

  it('a message older than 10 minutes starts the reply with "Sorry for the delay 🙏" (§6.9)', async () => {
    const from = '2348061230007';
    await h.deliver(from, [text(from, 'hi', { at: new Date(Date.now() - 15 * 60_000) })]);
    const [r] = await h.replies(from);
    expect(bodyOf(r!.payload).startsWith('Sorry for the delay 🙏\n')).toBe(true);
  });

  it('an unknown phone_number_id is dropped and marked ignored (§8.2 rule 1)', async () => {
    const from = '2348061230008';
    const m = text(from, 'hi');
    expect(await h.deliver(from, [m], '999999999999999')).toEqual(['ignored']);
    expect(await h.replies(from)).toEqual([]);
    const row = await t.db.selectFrom('inbound_messages').select('status').where('wa_message_id', '=', m.id as string).executeTakeFirstOrThrow();
    expect(row.status).toBe('ignored');
  });

  it('STOP opts the customer out; later messages get one notice; START opts back in', async () => {
    const from = '2348061230009';
    await h.deliver(from, [text(from, 'STOP')]);
    expect((await t.db.selectFrom('customers').select('opted_out_at').where('wa_id', '=', from).executeTakeFirstOrThrow()).opted_out_at).not.toBeNull();
    await h.deliver(from, [text(from, 'hi'), text(from, 'hello?')]);
    await h.deliver(from, [text(from, 'START')]);
    expect((await h.replies(from)).map((r) => r.intent)).toEqual(['stop_confirm', 'opted_out_notice', 'welcome']);
    expect((await t.db.selectFrom('customers').select('opted_out_at').where('wa_id', '=', from).executeTakeFirstOrThrow()).opted_out_at).toBeNull();
  });

  it('on the last attempt a failure marks the row dead, sends the best-effort error, and rethrows', async () => {
    const from = '2348061230010';
    const m = text(from, 'hi');
    await ingestWebhook(h.deps, envelope(from, [m]));
    const row = await t.db.selectFrom('inbound_messages').select('id').where('wa_message_id', '=', m.id as string).executeTakeFirstOrThrow();
    // A payload WP-02's normaliser cannot read stands in for any crash inside the job.
    await t.db.updateTable('inbound_messages').set({ payload: JSON.stringify({ broken: true }) as never }).where('id', '=', row.id).execute();
    await expect(handleInboundJob({ id: row.id }, { attemptsMade: 0, maxAttempts: 5 })).rejects.toThrow();
    expect((await t.db.selectFrom('inbound_messages').select('status').where('id', '=', row.id).executeTakeFirstOrThrow()).status).toBe('received'); // retried, not dead yet
    await expect(handleInboundJob({ id: row.id }, { attemptsMade: 4, maxAttempts: 5 })).rejects.toThrow();
    expect((await t.db.selectFrom('inbound_messages').select('status').where('id', '=', row.id).executeTakeFirstOrThrow()).status).toBe('dead');
    expect((await h.replies(from)).map((r) => r.intent)).toEqual(['error']);
  });
});

// ------------------------------------------------------------------------------------ lock ordering

async function lockOrdering(db: Db, from: string) {
  let active = 0;
  let maxActive = 0;
  const order: string[] = [];
  // releaseDeferred runs inside the engine's transaction, after the advisory lock: a critical-section probe.
  const h = harness(db, {
    releaseDeferred: async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await new Promise((r) => setTimeout(r, 25));
      active--;
      return 0;
    },
  });
  const msgs = Array.from({ length: 5 }, (_, i) => text(from, i === 0 ? '[AMK-P12]' : `msg ${i}`));
  await ingestWebhook(h.deps, envelope(from, msgs));
  const rows = await db.selectFrom('inbound_messages').select(['id', 'wa_message_id']).where('wa_message_id', 'in', msgs.map((m) => m.id as string)).execute();
  const ids = msgs.map((m) => rows.find((r) => r.wa_message_id === m.id)!.id);
  // All five at once - as five workers would pick them up.
  const results = await Promise.all(
    ids.map(async (id, i) => {
      const r = await handleInboundJob({ id }, { attemptsMade: 0, maxAttempts: 5 });
      order.push(String(i));
      return r.outcome;
    }),
  );
  return { h, results, maxActive, order };
}

describe('per-conversation lock (§13.6 rule 6) - PGlite', () => {
  let t: TestDb;
  beforeAll(async () => {
    t = await createTestDb({ seed: true });
  });
  afterEach(() => {
    setNotifier(null);
    configureConversation(null);
  });
  afterAll(async () => t?.close());

  it('two (here five) concurrent messages for one conversation never overlap and none is lost', async () => {
    const from = '2348061239001';
    const { h, results, maxActive } = await lockOrdering(t.db, from);
    expect(results).toEqual(['handled', 'handled', 'handled', 'handled', 'handled']);
    expect(maxActive).toBe(1);
    const c = await h.conv(from);
    expect(c!.version).toBe(6); // created at 1, +1 per message: every save saw the previous one (no lost update)
    expect(await h.replies(from)).toHaveLength(5);
  });
});

const pgUp = await tcpReachable(TEST_DATABASE_URL);

describe.skipIf(!pgUp)('per-conversation lock - real PostgreSQL', () => {
  let db: Db;
  beforeAll(async () => {
    db = createPgDb(TEST_DATABASE_URL);
    await migrate(db);
    const amk = await db.selectFrom('shops').select('id').where('short_code', '=', 'AMK').executeTakeFirst();
    if (!amk) await seed(db, { phoneNumberId: PNID });
  });
  afterAll(async () => {
    setNotifier(null);
    configureConversation(null);
    await db?.destroy();
  });

  it('concurrent messages for one chat are serialised by pg_advisory_xact_lock on separate connections', async () => {
    const from = `23480${String(Date.now()).slice(-8)}`;
    const { h, results, maxActive } = await lockOrdering(db, from);
    expect(results.every((r) => r === 'handled')).toBe(true);
    expect(maxActive).toBe(1);
    expect((await h.conv(from))!.version).toBe(6);
  });
});
