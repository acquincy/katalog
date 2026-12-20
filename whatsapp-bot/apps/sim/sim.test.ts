/**
 * Simulator v0 (KATALOG.md §13.7.3, WP-03 acceptance "a scripted 'hi' receives a reply-button message
 * through SimTransport").
 *
 * End to end without Docker: sim builds a Meta-shaped webhook, signs it with the dev app secret and POSTs
 * it over real HTTP to apps/web (real ingress: signature check, insert, enqueue - WP-02). A stand-in inbound
 * handler (the conversation router is WP-04) answers through notify.send(); the outbound worker sends via
 * SimTransport; the sim reads the reply from the store and can tap its buttons.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { FakeClock, InMemoryQueueSystem, InMemoryTokenBucket, NotImplementedError, QUEUES, silentLogger, testConfig, type QueueSystem } from '@katalog/platform';
import { createNotifier, MemorySimStore, send, setNotifier, SimTransport, type SimRecord } from '@katalog/notify';
import { parseWebhook, verifySignature } from '@katalog/wa';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../web/app.js';
import { registerOutboundWith } from '../worker/handlers/outbound.js';
import { resolveTap, renderRecord, tappables } from './render.js';
import { resolvePersona, SimSession } from './session.js';
import { buttonReplyMessage, inboundEnvelope, signEnvelope, templateButtonMessage, textMessage } from './webhook.js';
import { runCli, sessionDeps } from './main.js';

const config = testConfig({ WA_TRANSPORT: 'sim' });
const NUM = { wabaId: config.WA_WABA_ID, phoneNumberId: config.WA_PHONE_NUMBER_ID };
const TUNDE = resolvePersona('customer');

describe('sim webhooks (Meta envelope + X-Hub-Signature-256)', () => {
  it('signs the exact bytes it sends; ingress verification accepts it and rejects a tampered body', () => {
    const signed = signEnvelope(inboundEnvelope(NUM, TUNDE, [textMessage(TUNDE, 'hi')]), config.WA_APP_SECRET);
    expect(verifySignature(Buffer.from(signed.body), signed.headers['x-hub-signature-256'], config.WA_APP_SECRET)).toBe(true);
    expect(verifySignature(Buffer.from(signed.body.replace('hi', 'ho')), signed.headers['x-hub-signature-256'], config.WA_APP_SECRET)).toBe(false);
    const env = JSON.parse(signed.body);
    expect(env).toMatchObject({
      object: 'whatsapp_business_account',
      entry: [{ id: NUM.wabaId, changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { phone_number_id: NUM.phoneNumberId }, contacts: [{ wa_id: TUNDE.waId, profile: { name: 'Tunde' } }], messages: [{ from: TUNDE.waId, type: 'text', text: { body: 'hi' } }] } }] }],
    });
    expect(env.entry[0].changes[0].value.messages[0].timestamp).toMatch(/^\d{10}$/);
  });

  it('WP-02 parseWebhook understands sim text, button_reply and template-button payloads', () => {
    const env = inboundEnvelope(NUM, TUNDE, [
      textMessage(TUNDE, 'Hi I want Ankara Gown [AMK-P12]', { id: 'wamid.SIMIN1' }),
      buttonReplyMessage(TUNDE, { id: 'var:AMK-P12:V2', title: 'M' }, 'wamid.OUT1', { id: 'wamid.SIMIN2' }),
      templateButtonMessage(TUNDE, { payload: 'pay:paid:KT-4821', text: "I've paid" }, 'wamid.OUT2', { id: 'wamid.SIMIN3' }),
    ]);
    let parsed;
    try {
      parsed = parseWebhook(env);
    } catch (e) {
      if (e instanceof NotImplementedError) return; // WP-02 not landed in this tree
      throw e;
    }
    expect(parsed.unparsed).toEqual([]);
    expect(parsed.messages.map((m) => [m.type, m.fromWaId, m.text ?? m.replyId, m.contextWamid])).toEqual([
      ['text', TUNDE.waId, 'Hi I want Ankara Gown [AMK-P12]', null],
      ['interactive', TUNDE.waId, 'var:AMK-P12:V2', 'wamid.OUT1'],
      ['button', TUNDE.waId, 'pay:paid:KT-4821', 'wamid.OUT2'],
    ]);
  });
});

describe('render + tap resolution', () => {
  const rec: SimRecord = {
    seq: 1,
    at: '2026-12-17T09:00:00.000Z',
    phoneNumberId: NUM.phoneNumberId,
    to: { waId: TUNDE.waId, bsuid: null },
    waMessageId: 'wamid.SIMx',
    idempotencyKey: 'k',
    body: {
      type: 'interactive',
      interactive: {
        type: 'button',
        header: { type: 'image', image: { link: 'https://cdn.example.test/p12.jpg' } },
        body: { text: '*Ankara Gown* · ₦15,000' },
        action: { buttons: ['S', 'M', 'L'].map((s, i) => ({ type: 'reply', reply: { id: `var:AMK-P12:V${i + 1}`, title: s } })) },
      },
    },
  };
  it('lists the buttons and resolves a tap by index, title or id', () => {
    expect(tappables(rec).map((t) => (t.kind === 'button' ? t.title : ''))).toEqual(['S', 'M', 'L']);
    expect(resolveTap(rec, '2')).toMatchObject({ id: 'var:AMK-P12:V2' });
    expect(resolveTap(rec, 'm')).toMatchObject({ id: 'var:AMK-P12:V2' });
    expect(resolveTap(rec, 'var:AMK-P12:V3')).toMatchObject({ title: 'L' });
    expect(resolveTap(rec, 'XL')).toBeUndefined();
    expect(renderRecord(rec)).toContain('[1] S   [2] M   [3] L');
  });
});

describe('scripted "hi" -> reply buttons through SimTransport (end to end)', () => {
  let t: TestDb;
  let app: FastifyInstance;
  let queues: InMemoryQueueSystem;
  let store: MemorySimStore;
  let url: string;
  let pump: NodeJS.Timeout;
  const clock = new FakeClock();
  const seen: string[] = [];

  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    queues = new InMemoryQueueSystem(clock);
    store = new MemorySimStore();
    const transport = new SimTransport({ appEnv: config.APP_ENV, store, now: () => clock.now() });
    const deps = { config, db: t.db, queues: queues as QueueSystem, logger: silentLogger, clock };
    const notifier = createNotifier({ ...deps, transport, limiter: new InMemoryTokenBucket(clock), sleep: async (ms) => void clock.advance(ms) });
    registerOutboundWith(deps, notifier);
    // Stand-in for WP-04's conversation router: answer every inbound with the hello buttons via notify.send().
    queues.process<{ id: string; traceId?: string }>(QUEUES.inbound, async (job) => {
      const m = await t.db.selectFrom('inbound_messages').selectAll().where('id', '=', job.data.id).executeTakeFirstOrThrow();
      const p = m.payload as { type?: string; text?: { body?: string }; interactive?: { button_reply?: { id: string } } };
      seen.push(p.text?.body ?? p.interactive?.button_reply?.id ?? '?');
      await send({
        to: { waId: m.from_wa_id },
        phoneNumberId: m.phone_number_id,
        kind: 'buttons',
        intent: 'menu',
        payload: {
          kind: 'buttons',
          body: 'Hi 👋 Welcome to Katalog. What would you like to do?',
          buttons: [
            { id: 'nav:orders', title: 'My orders' },
            { id: 'nav:help', title: 'Help' },
          ],
        },
        idempotencyKey: `${m.wa_message_id}:reply`, // §7.6 `wamid.X:reply`
        conversation: { windowExpiresAt: new Date(clock.now().getTime() + 24 * 3_600_000) },
        traceId: job.data.traceId,
      });
    });
    app = await buildApp(deps);
    url = `${await app.listen({ port: 0, host: '127.0.0.1' })}/webhooks/whatsapp`;
    pump = setInterval(() => void queues.runDue().catch(() => undefined), 20);
  });
  afterAll(async () => {
    clearInterval(pump);
    setNotifier(null);
    await app?.close();
    await t?.close();
  });

  it('Tunde says "hi" and gets a reply-button message; tapping a button posts a button_reply', async () => {
    const s = new SimSession(TUNDE, sessionDeps(config, { url, store }));
    const r = await s.sendText('hi', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(r.httpStatus).toBe(200);
    expect(r.replies).toHaveLength(1);
    expect(r.replies[0]!.body).toMatchObject({ type: 'interactive', interactive: { type: 'button' } });
    expect(tappables(r.replies[0]!).map((o) => (o.kind === 'button' ? o.title : ''))).toEqual(['My orders', 'Help']);
    const row = await t.db.selectFrom('outbound_messages').selectAll().where('wa_message_id', '=', r.replies[0]!.waMessageId).executeTakeFirstOrThrow();
    expect(row).toMatchObject({ status: 'sent', mode: 'session', intent: 'menu', to_wa_id: TUNDE.waId });

    const tap = await s.tap('Help', { timeoutMs: 5_000, until: (x) => x.length >= 1 });
    expect(tap.tapped).toMatchObject({ id: 'nav:help' });
    expect(tap.httpStatus).toBe(200);
    expect(seen).toEqual(['hi', 'nav:help']);
  });

  it('a bad signature is refused by ingress (401) and nothing is answered', async () => {
    const s = new SimSession(TUNDE, { ...sessionDeps(config, { url, store }), appSecret: 'wrong-secret' });
    const r = await s.sendText('hi again', { timeoutMs: 300 });
    expect(r.httpStatus).toBe(401);
    expect(r.replies).toEqual([]);
  });

  it('the CLI refuses APP_ENV=prod', async () => {
    const lines: string[] = [];
    expect(await runCli(['chat', 'hi'], { ...config, APP_ENV: 'prod' }, (l) => lines.push(l))).toBe(1);
    expect(lines.join()).toMatch(/forbidden when APP_ENV=prod/);
  });

  it('`pnpm sim chat` prints the reply', async () => {
    const lines: string[] = [];
    const code = await runCli(['chat', '--as', 'chioma', '--url', url, '--wait', '3000', 'hello'], config, (l) => lines.push(l), { store });
    expect(code).toBe(0);
    const text = lines.join('\n');
    expect(text).toContain('Katalog -> Chioma  (interactive/button');
    expect(text).toContain('[1] My orders   [2] Help');
  });
});
