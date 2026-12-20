/**
 * notify.send() + the outbound job - KATALOG.md §6.6, §13.6 rule 5, §7.6, §8.9, §13.7.4.
 * PGlite (no Docker), in-memory queue, in-memory token buckets, SimTransport with fault injection, and a
 * FakeClock that the sender's `sleep` advances (so pacing is measured in simulated time).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  FakeClock,
  InMemoryQueueSystem,
  InMemoryTokenBucket,
  newId,
  outboundQueueName,
  silentLogger,
  testConfig,
  TEST_ENV,
  type Config,
} from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import {
  createNotifier,
  MemorySimStore,
  OutboundValidationError,
  RetryLaterError,
  SimTransport,
  type KatalogNotifier,
  type OutboundRequest,
  type StoredPayload,
} from '@katalog/notify';

const PNID = TEST_ENV.WA_PHONE_NUMBER_ID!;
let t: TestDb;
beforeAll(async () => {
  t = await createTestDb();
});
afterAll(async () => t?.close());

let phoneSeq = 0;
/** A fresh recipient per test so per-recipient ordering never mixes tests (E.164 without plus). */
const newPhone = (): string => `2348090${String(++phoneSeq).padStart(6, '0')}`;

interface Harness {
  clock: FakeClock;
  queues: InMemoryQueueSystem;
  store: MemorySimStore;
  transport: SimTransport;
  notifier: KatalogNotifier;
}

function harness(config: Partial<Config> = {}): Harness {
  const clock = new FakeClock();
  const queues = new InMemoryQueueSystem(clock);
  const store = new MemorySimStore();
  const transport = new SimTransport({ appEnv: 'dev', store, now: () => clock.now() });
  const notifier = createNotifier({
    config: { ...testConfig(), ...config },
    db: t.db,
    queues,
    logger: silentLogger,
    clock,
    transport,
    limiter: new InMemoryTokenBucket(clock),
    sleep: async (ms) => {
      clock.advance(ms);
    },
  });
  queues.process<{ outboundMessageId: string }>(outboundQueueName(PNID), async (job) => {
    await notifier.processOutboundJob(job.data, { attemptsMade: job.attemptsMade });
  });
  return { clock, queues, store, transport, notifier };
}

const hello = (to: string, key: string, extra: Partial<OutboundRequest> = {}): OutboundRequest => ({
  to: { waId: to },
  kind: 'buttons',
  intent: 'menu',
  payload: { kind: 'buttons', body: 'Hi 👋 What would you like to do?', buttons: [{ id: 'nav:menu', title: 'Menu' }, { id: 'nav:help', title: 'Help' }] },
  idempotencyKey: key,
  conversation: { windowExpiresAt: new Date('2026-12-18T09:00:00Z') }, // open (FakeClock starts 2026-12-17T09:00Z)
  ...extra,
});

const row = (id: string) => t.db.selectFrom('outbound_messages').selectAll().where('id', '=', id).executeTakeFirstOrThrow();

const orderConfirmedFallback = {
  name: 'customer_order_confirmed',
  language: 'en',
  components: [
    {
      type: 'body',
      parameters: ['Amaka Styles', 'KT-4821', '35,000', 'Wema Bank', '9912345678', 'KATALOG/AMAKA STYLES', '2:05pm'].map((text) => ({ type: 'text', text })),
    },
  ],
};

describe('notify.send() idempotency (§6.6, §7.6)', () => {
  it('same idempotency key twice -> one row and one transport call', async () => {
    const h = harness();
    const to = newPhone();
    const a = await h.notifier.send(hello(to, `KT-4821:payment_details:v1:${to}`));
    const b = await h.notifier.send(hello(to, `KT-4821:payment_details:v1:${to}`));
    expect(a.outcome).toBe('queued');
    expect(b).toMatchObject({ outcome: 'duplicate', outboundMessageId: a.outboundMessageId });
    await h.queues.drain();
    const rows = await t.db.selectFrom('outbound_messages').selectAll().where('to_wa_id', '=', to).execute();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'sent', status_rank: 1, mode: 'session', attempts: 1, pricing_category: 'service' });
    expect(rows[0]!.wa_message_id).toMatch(/^wamid\.SIM/);
    expect(h.store.list()).toHaveLength(1);
    // a retried job finds wa_message_id set and does not resend
    expect(await h.notifier.processOutboundJob({ outboundMessageId: a.outboundMessageId! }, { attemptsMade: 1 })).toBe('skipped');
    await h.notifier.send(hello(to, `KT-4821:payment_details:v1:${to}`));
    await h.queues.drain();
    expect(h.store.list()).toHaveLength(1);
  });

  it('a duplicate of a stuck queued row re-enqueues it (same row, still one send)', async () => {
    const h = harness();
    const to = newPhone();
    const a = await h.notifier.send(hello(to, `k-stuck-${to}`));
    const h2 = harness(); // a fresh process whose queue lost the job
    const b = await h2.notifier.send(hello(to, `k-stuck-${to}`));
    expect(b).toMatchObject({ outcome: 'duplicate', outboundMessageId: a.outboundMessageId });
    await h2.queues.drain();
    await h.queues.drain();
    expect(h2.store.list().length + h.store.list().length).toBe(1);
  });

  it('rejects an invalid message before storing anything (over-long button title)', async () => {
    const h = harness();
    const to = newPhone();
    const bad = hello(to, `k-bad-${to}`, {
      payload: { kind: 'buttons', body: 'x', buttons: [{ id: 'nav:menu', title: 'This title is far too long' }] },
    });
    await expect(h.notifier.send(bad)).rejects.toBeInstanceOf(OutboundValidationError);
    expect(await t.db.selectFrom('outbound_messages').selectAll().where('to_wa_id', '=', to).execute()).toHaveLength(0);
  });

  it('rejects an unknown template name', async () => {
    const h = harness();
    const to = newPhone();
    await expect(
      h.notifier.send(hello(to, `k-tpl-${to}`, { templateFallback: { name: 'not_a_template', language: 'en', components: [] } })),
    ).rejects.toThrow(/unknown fallback template/);
  });
});

describe('window decision at send time (§6.6 decide, F6, §8.9)', () => {
  it('reads the window from conversations (last_inbound_at + 24h) when the caller gives none', async () => {
    const h = harness();
    const to = newPhone();
    await t.db
      .insertInto('conversations')
      .values({ phone_number_id: PNID, wa_id: to, last_inbound_at: new Date('2026-12-17T08:00:00Z'), window_expires_at: null })
      .execute();
    const r = await h.notifier.send({ ...hello(to, `k-conv-${to}`), conversation: undefined });
    expect(r).toMatchObject({ outcome: 'queued', mode: 'session' });
  });

  it('no conversation row -> window closed -> template if one is given', async () => {
    const h = harness();
    const to = newPhone();
    const r = await h.notifier.send({ ...hello(to, `k-noconv-${to}`, { intent: 'payment_details', templateFallback: orderConfirmedFallback }), conversation: undefined });
    expect(r).toMatchObject({ outcome: 'queued', mode: 'template' });
    await h.queues.drain();
    const rec = h.store.list()[0]!;
    expect(rec.body).toMatchObject({ type: 'template', template: { name: 'customer_order_confirmed', language: { code: 'en' } } });
    expect(await row(r.outboundMessageId!)).toMatchObject({ mode: 'template', template_name: 'customer_order_confirmed', pricing_category: 'utility' });
  });

  it('inside the last 10 minutes of the window counts as closed', async () => {
    const h = harness();
    const to = newPhone();
    const r = await h.notifier.send(hello(to, `k-margin-${to}`, { critical: true, conversation: { windowExpiresAt: new Date('2026-12-17T09:05:00Z') } }));
    expect(r.outcome).toBe('deferred');
  });

  it('closed + critical + no template -> deferred (no job); closed + not critical -> dropped (refused, alerted)', async () => {
    const h = harness();
    const to = newPhone();
    const closed = { windowExpiresAt: new Date('2026-12-16T09:00:00Z') };
    const d = await h.notifier.send(hello(to, `k-def-${to}`, { critical: true, conversation: closed }));
    const x = await h.notifier.send(hello(to, `k-drop-${to}`, { critical: false, conversation: closed }));
    expect(d.outcome).toBe('deferred');
    expect(x.outcome).toBe('dropped');
    expect((await row(d.outboundMessageId!)).status).toBe('deferred');
    expect((await row(x.outboundMessageId!)).status).toBe('dropped');
    expect(h.queues.waiting()).toBe(0);
    await h.queues.drain();
    expect(h.store.list()).toHaveLength(0);
  });

  it('kill switch force_template_only sends the template even inside the window', async () => {
    const h = harness({ FEATURE_FLAGS_DEFAULTS: { force_template_only: true } });
    const to = newPhone();
    const r = await h.notifier.send(hello(to, `k-force-${to}`, { templateFallback: orderConfirmedFallback }));
    expect(r.mode).toBe('template');
  });

  it('staging drops recipients outside STAGING_RECIPIENT_ALLOWLIST (§13.7.4)', async () => {
    const allowed = newPhone();
    const h = harness({ APP_ENV: 'staging', STAGING_RECIPIENT_ALLOWLIST: [allowed] });
    const other = newPhone();
    expect((await h.notifier.send(hello(other, `k-stg-${other}`))).outcome).toBe('dropped');
    expect((await h.notifier.send(hello(allowed, `k-stg-${allowed}`))).outcome).toBe('queued');
  });

  it('releaseDeferred() re-queues deferred messages on the next inbound, prefixed "While you were away:"', async () => {
    const h = harness();
    const to = newPhone();
    const d = await h.notifier.send(hello(to, `k-rel-${to}`, { critical: true, conversation: { windowExpiresAt: null } }));
    expect(d.outcome).toBe('deferred');
    expect(await h.notifier.releaseDeferred({ waId: to })).toBe(1);
    await h.queues.drain();
    const rec = h.store.list()[0]!;
    expect((rec.body as { interactive: { body: { text: string } } }).interactive.body.text).toMatch(/^While you were away:\nHi 👋/);
    expect((await row(d.outboundMessageId!)).status).toBe('sent');
    expect(await h.notifier.releaseDeferred({ waId: to })).toBe(0);
  });

  it('send({ tx }) writes the row inside the caller transaction (rolled back with it)', async () => {
    const h = harness();
    const to = newPhone();
    await expect(
      t.db.transaction().execute(async (tx) => {
        await h.notifier.send(hello(to, `k-tx-${to}`), { tx });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    expect(await t.db.selectFrom('outbound_messages').selectAll().where('to_wa_id', '=', to).execute()).toHaveLength(0);
    // its job finds no row: retried a few times, then logged as an orphan - never sent
    await h.queues.drain();
    for (let i = 0; i < 4; i++) {
      h.clock.advance(400_000);
      await h.queues.runDue();
    }
    expect(h.store.list()).toHaveLength(0);

    const ok = await t.db.transaction().execute((tx) => h.notifier.send(hello(to, `k-tx2-${to}`), { tx }));
    await h.queues.drain();
    expect((await row(ok.outboundMessageId!)).status).toBe('sent');
  });
});

describe('rate limits and ordering (§6.6, F20, F21)', () => {
  it('a burst above 70/s on one number is paced, not dropped', async () => {
    const h = harness();
    const start = h.clock.now().getTime();
    const ids: string[] = [];
    for (let i = 0; i < 100; i++) {
      const to = newPhone();
      ids.push((await h.notifier.send(hello(to, `k-burst-${to}`))).outboundMessageId!);
    }
    await h.queues.drain();
    expect(h.store.list()).toHaveLength(100);
    const statuses = await t.db.selectFrom('outbound_messages').select('status').where('id', 'in', ids).execute();
    expect(statuses.every((s) => s.status === 'sent')).toBe(true);
    // 70 burst, then 70/s: the last 30 need ~429 ms of simulated time
    expect(h.clock.now().getTime() - start).toBeGreaterThanOrEqual(420);
  });

  it('pair pacing: burst 3 then 1 per 2 s, in order, even if a later job runs first', async () => {
    const h = harness();
    const to = newPhone();
    const start = h.clock.now().getTime();
    const sent: string[] = [];
    for (let i = 1; i <= 5; i++) sent.push((await h.notifier.send(hello(to, `k-pair-${to}-${i}`))).outboundMessageId!);
    // the 5th job runs first: it must send 1..5 in order
    expect(await h.notifier.processOutboundJob({ outboundMessageId: sent[4]! })).toBe('sent');
    expect(h.store.list().map((r) => r.idempotencyKey)).toEqual([1, 2, 3, 4, 5].map((i) => `k-pair-${to}-${i}`));
    expect(h.clock.now().getTime() - start).toBeGreaterThanOrEqual(4_000);
    await h.queues.drain(); // the other jobs find their rows sent: no resend
    expect(h.store.list()).toHaveLength(5);
  });
});

describe('error handling (§6.6, §13.6 rule 14, modules/wa/errors.ts)', () => {
  it('retries retryable errors (HTTP 500, 131056) with backoff, then sends', async () => {
    const h = harness();
    const to = newPhone();
    h.transport.failNext({ httpStatus: 500, metaCode: null });
    h.transport.failNext({ httpStatus: 400, metaCode: 131056 });
    const r = await h.notifier.send(hello(to, `k-retry-${to}`));
    await h.queues.runDue();
    expect((await row(r.outboundMessageId!)).status).toBe('queued');
    for (let i = 0; i < 3; i++) {
      h.clock.advance(10_000);
      await h.queues.runDue();
    }
    expect(await row(r.outboundMessageId!)).toMatchObject({ status: 'sent', attempts: 3, error_code: null });
  });

  it('non-retryable 131026 is not retried: failed + failed_at, one attempt', async () => {
    const h = harness();
    const to = newPhone();
    h.transport.failNext({ httpStatus: 400, metaCode: 131026 });
    const r = await h.notifier.send(hello(to, `k-131026-${to}`));
    await h.queues.drain();
    h.clock.advance(600_000);
    await h.queues.runDue();
    const x = await row(r.outboundMessageId!);
    expect(x).toMatchObject({ status: 'failed', status_rank: 9, error_code: 131026, attempts: 1 });
    expect(x.failed_at).toBeInstanceOf(Date);
    expect(h.store.list()).toHaveLength(0);
  });

  it('131047 converts to the template when one exists', async () => {
    const h = harness();
    const to = newPhone();
    h.transport.failNext({ httpStatus: 400, metaCode: 131047 });
    const r = await h.notifier.send(hello(to, `k-131047-${to}`, { intent: 'payment_details', templateFallback: orderConfirmedFallback }));
    expect(r.mode).toBe('session');
    await h.queues.drain();
    const x = await row(r.outboundMessageId!);
    expect(x).toMatchObject({ status: 'sent', mode: 'template', template_name: 'customer_order_confirmed', error_code: null, attempts: 2 });
    expect((x.payload as unknown as StoredPayload).switchedFromSession).toBe(true);
    expect(h.store.list()[0]!.body).toMatchObject({ type: 'template' });
  });

  it('131047 without a template: critical -> deferred, otherwise dropped', async () => {
    const h = harness();
    const a = newPhone();
    const b = newPhone();
    h.transport.failNext({ httpStatus: 400, metaCode: 131047 }, 2);
    const crit = await h.notifier.send(hello(a, `k-131047c-${a}`, { critical: true }));
    const non = await h.notifier.send(hello(b, `k-131047n-${b}`));
    await h.queues.drain();
    expect((await row(crit.outboundMessageId!)).status).toBe('deferred');
    expect((await row(non.outboundMessageId!)).status).toBe('dropped');
  });

  it('dead-letters after 8 attempts (§6.9 outbound: 8, 2 s -> 5 min)', async () => {
    const h = harness();
    const to = newPhone();
    h.transport.failNext({ httpStatus: 503, metaCode: null }, 20);
    const r = await h.notifier.send(hello(to, `k-dead-${to}`));
    for (let i = 0; i < 12; i++) {
      await h.queues.runDue();
      h.clock.advance(400_000);
    }
    expect(await row(r.outboundMessageId!)).toMatchObject({ status: 'failed', attempts: 8 });
  });

  it('368 pauses the number: failed, and later jobs for that number wait (not sent)', async () => {
    const h = harness();
    const a = newPhone();
    const b = newPhone();
    h.transport.failNext({ httpStatus: 400, metaCode: 368 });
    const first = await h.notifier.send(hello(a, `k-368-${a}`));
    await h.queues.drain();
    expect((await row(first.outboundMessageId!)).status).toBe('failed');
    expect(h.notifier.breakers.isOpen(`number:${PNID}`)).toBe(true);
    const second = await h.notifier.send(hello(b, `k-368b-${b}`));
    await expect(h.notifier.processOutboundJob({ outboundMessageId: second.outboundMessageId! })).rejects.toBeInstanceOf(RetryLaterError);
    h.notifier.breakers.reset(`number:${PNID}`);
    expect(await h.notifier.processOutboundJob({ outboundMessageId: second.outboundMessageId! })).toBe('sent');
  });

  it('131048 trips the shop breaker (§6.6 circuit-break that shop)', async () => {
    const h = harness();
    const shopId = newId();
    const a = newPhone();
    h.transport.failNext({ httpStatus: 400, metaCode: 131048 });
    const r = await h.notifier.send(hello(a, `k-131048-${a}`, { shopId }));
    await h.queues.drain();
    expect((await row(r.outboundMessageId!)).status).toBe('failed');
    expect(h.notifier.breakers.isOpen(`shop:${shopId}`)).toBe(true);
  });

  it('a job whose row is not visible yet is retried, then logged as an orphan', async () => {
    const h = harness();
    const id = newId();
    await expect(h.notifier.processOutboundJob({ outboundMessageId: id }, { attemptsMade: 0 })).rejects.toBeInstanceOf(RetryLaterError);
    expect(await h.notifier.processOutboundJob({ outboundMessageId: id }, { attemptsMade: 3 })).toBe('orphan');
  });

  it('requeueQueued() re-enqueues old queued rows whose job was lost', async () => {
    const h = harness();
    const to = newPhone();
    const r = await h.notifier.send(hello(to, `k-rq-${to}`));
    const h2 = harness();
    h2.clock.set('2026-12-31T00:00:00Z');
    expect(await h2.notifier.requeueQueued(60_000)).toBeGreaterThanOrEqual(1);
    await h2.queues.drain();
    expect((await row(r.outboundMessageId!)).status).toBe('sent');
  });
});
