/**
 * Scenario: week-1 "hello on a real phone" (WP-04, KATALOG.md §6.8.1, §8.1, §8.2, §13.7.3).
 *
 * Real path, no stand-ins: sim builds a signed Meta webhook -> apps/web ingress (WP-02: verify, store,
 * enqueue) -> worker `inbound` handler (WP-04: lock, route, state) -> notify.send() (WP-03) -> worker
 * `outbound` handler -> SimTransport -> the sim reads the reply and taps its buttons.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { FakeClock, InMemoryQueueSystem, InMemoryTokenBucket, silentLogger, testConfig, type QueueSystem } from '@katalog/platform';
import { createNotifier, MemorySimStore, setNotifier, SimTransport } from '@katalog/notify';
import { configureConversation } from '@katalog/conversation';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../../apps/web/app.js';
import { registerOutboundWith } from '../../apps/worker/handlers/outbound.js';
import { registerInboundWith } from '../../apps/worker/handlers/inbound.js';
import { tappables } from '../../apps/sim/render.js';
import { SimSession } from '../../apps/sim/session.js';
import { sessionDeps } from '../../apps/sim/main.js';
import { inboundEnvelope, postWebhook, signEnvelope, textMessage } from '../../apps/sim/webhook.js';

const config = testConfig({ WA_TRANSPORT: 'sim' });

describe('scenario: hello on a real phone (sim -> ingress -> inbound -> notify -> SimTransport)', () => {
  let t: TestDb;
  let app: FastifyInstance;
  let url: string;
  let store: MemorySimStore;
  let pump: NodeJS.Timeout;
  const clock = new FakeClock(new Date());

  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    const queues = new InMemoryQueueSystem(clock);
    store = new MemorySimStore();
    const transport = new SimTransport({ appEnv: config.APP_ENV, store, now: () => clock.now() });
    const deps = { config, db: t.db, queues: queues as QueueSystem, logger: silentLogger, clock };
    const notifier = createNotifier({ ...deps, transport, limiter: new InMemoryTokenBucket(clock), sleep: async (ms) => void clock.advance(ms) });
    registerOutboundWith(deps, notifier);
    registerInboundWith(deps, { releaseDeferred: (r, o) => notifier.releaseDeferred(r, o) });
    app = await buildApp(deps);
    url = `${await app.listen({ port: 0, host: '127.0.0.1' })}/webhooks/whatsapp`;
    pump = setInterval(() => void queues.runDue().catch(() => undefined), 20);
  });
  afterAll(async () => {
    clearInterval(pump);
    setNotifier(null);
    configureConversation(null);
    await app?.close();
    await t?.close();
  });

  const session = (waId: string, name: string) => new SimSession({ waId, name }, sessionDeps(config, { url, store }));
  const titles = (r: Parameters<typeof tappables>[0]) => tappables(r).map((o) => (o.kind === 'template_button' ? o.text : o.title));

  it('"hi" from 2348031234567 gets the welcome with the main-menu buttons; a repeat of the same wamid gets no second reply', async () => {
    const tunde = session('2348031234567', 'Tunde');
    const r = await tunde.sendText('hi', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(r.httpStatus).toBe(200);
    expect(r.replies).toHaveLength(1);
    expect(r.replies[0]!.body).toMatchObject({ type: 'interactive', interactive: { type: 'button' } });
    expect(titles(r.replies[0]!)).toEqual(['Menu', 'My orders', 'Help']);

    // Meta redelivers the exact same message (same wamid): ingress dedupes, the engine would too.
    const before = store.list().length;
    const m = textMessage({ waId: '2348031234567', name: 'Tunde' }, 'hi', { id: 'wamid.SCENARIO.DUP1' });
    const signed = () => signEnvelope(inboundEnvelope({ wabaId: config.WA_WABA_ID, phoneNumberId: config.WA_PHONE_NUMBER_ID }, { waId: '2348031234567', name: 'Tunde' }, [m]), config.WA_APP_SECRET);
    expect(await postWebhook(url, signed())).toBe(200);
    const first = await tunde.waitForReplies(before, { timeoutMs: 3_000, until: (x) => x.length >= 1 });
    expect(first).toHaveLength(1);
    expect(await postWebhook(url, signed())).toBe(200);
    const again = await tunde.waitForReplies(before, { timeoutMs: 1_000, quietMs: 600 });
    expect(again).toHaveLength(1);
  });

  it('tapping Help answers with help; a deep link opens the product placeholder card (TODO WP-11)', async () => {
    const chioma = session('2348039876543', 'Chioma');
    await chioma.sendText('hello', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    const help = await chioma.tap('Help', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(help.tapped).toMatchObject({ id: 'nav:help' });
    expect(help.replies).toHaveLength(1);

    const card = await chioma.sendText('Hi! I want Ankara Gown [AMK-P12.7Q]', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(card.replies).toHaveLength(1);
    const body = card.replies[0]!.body as { interactive: { body: { text: string } } };
    expect(body.interactive.body.text).toContain('*Ankara Gown* · ₦15,000');
    expect(titles(card.replies[0]!)).toEqual(['See other items', 'Menu']);
    const conv = await t.db.selectFrom('conversations').select(['customer_state']).where('wa_id', '=', '2348039876543').executeTakeFirstOrThrow();
    expect(conv.customer_state).toBe('VIEWING_PRODUCT');

    const browse = await chioma.tap('See other items', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(browse.replies[0]!.body).toMatchObject({ type: 'interactive', interactive: { type: 'list' } });
  });
});
