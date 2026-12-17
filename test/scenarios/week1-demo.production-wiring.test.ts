/**
 * Week-1 exit demo (KATALOG.md §14.3 week 1, BACKLOG "Week 1"): proven through the PRODUCTION wiring.
 *
 * Unlike hello-on-a-real-phone.test.ts (which wires the inbound/outbound handlers by hand), this test uses
 * exactly what `apps/worker/main.ts` and `apps/web/main.ts` use: `registerHandlers(deps)` (one notifier per
 * process, shared by outbound + inbound) and `buildApp(deps)`. Only the transport (SimTransport with an
 * in-memory store) and the token bucket (in-memory, no Redis) are injected.
 *
 * Path: signed Meta webhook from a number Katalog has never seen -> POST /webhooks/whatsapp (HMAC on raw
 * body, insert inbound_messages ON CONFLICT DO NOTHING, enqueue) -> `inbound` queue -> conversation engine
 * -> notify.send() -> `outbound-<phone_number_id>` queue -> SimTransport. A redelivery of the same wamid is
 * stored once, processed once, and answered once.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { InMemoryQueueSystem, InMemoryTokenBucket, silentLogger, systemClock, testConfig, type QueueSystem } from '@katalog/platform';
import { MemorySimStore, setNotifier, SimTransport, type SimRecord } from '@katalog/notify';
import { configureConversation } from '@katalog/conversation';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../../apps/web/app.js';
import { registerHandlers } from '../../apps/worker/handlers/index.js';
import { inboundEnvelope, signEnvelope, textMessage } from '../../apps/sim/webhook.js';

const config = testConfig({ WA_TRANSPORT: 'sim' });
const UNKNOWN = { waId: '2348055550001', name: 'New Customer' }; // not in the seed

describe('week-1 demo through production wiring (registerHandlers + buildApp)', () => {
  let t: TestDb;
  let app: FastifyInstance;
  let queues: InMemoryQueueSystem;
  let store: MemorySimStore;

  const post = async (body: { body: string; headers: Record<string, string> }) =>
    app.inject({ method: 'POST', url: '/webhooks/whatsapp', payload: body.body, headers: body.headers });

  /** Drain due jobs until nothing changes (inbound -> outbound fan-out takes a few rounds). */
  const drain = async () => {
    for (let i = 0; i < 20; i++) await queues.runDue();
  };
  const repliesTo = (waId: string): SimRecord[] => store.list().filter((r) => r.to.waId === waId);

  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    queues = new InMemoryQueueSystem(systemClock);
    store = new MemorySimStore();
    const deps = { config, db: t.db, queues: queues as QueueSystem, logger: silentLogger, clock: systemClock };
    registerHandlers(deps, {
      transport: new SimTransport({ appEnv: config.APP_ENV, store }),
      limiter: new InMemoryTokenBucket(systemClock),
    });
    app = await buildApp(deps);
  });
  afterAll(async () => {
    setNotifier(null);
    configureConversation(null);
    await app?.close();
    await t?.close();
  });

  it('rejects a bad signature with 401 and stores nothing', async () => {
    const env = inboundEnvelope({ wabaId: config.WA_WABA_ID, phoneNumberId: config.WA_PHONE_NUMBER_ID }, UNKNOWN, [
      textMessage(UNKNOWN, 'hi', { id: 'wamid.AUDIT.BADSIG' }),
    ]);
    const signed = signEnvelope(env, 'not-the-app-secret');
    const res = await post(signed);
    expect(res.statusCode).toBe(401);
    const rows = await t.db.selectFrom('inbound_messages').select('id').where('wa_message_id', '=', 'wamid.AUDIT.BADSIG').execute();
    expect(rows).toHaveLength(0);
  });

  it('"hi" from an unknown number gets the welcome with [Menu][My orders][Help]; a redelivery gets no second reply', async () => {
    const env = inboundEnvelope({ wabaId: config.WA_WABA_ID, phoneNumberId: config.WA_PHONE_NUMBER_ID }, UNKNOWN, [
      textMessage(UNKNOWN, 'hi', { id: 'wamid.AUDIT.HELLO1' }),
    ]);
    const signed = signEnvelope(env, config.WA_APP_SECRET);

    // Ingress answers 200 before any business work happens (nothing has been processed yet).
    const first = await post(signed);
    expect(first.statusCode).toBe(200);
    expect(repliesTo(UNKNOWN.waId)).toHaveLength(0);

    await drain();
    const replies = repliesTo(UNKNOWN.waId);
    expect(replies).toHaveLength(1);
    expect(replies[0]!.to.waId).toBe(UNKNOWN.waId); // E.164 without plus
    expect(replies[0]!.phoneNumberId).toBe(config.WA_PHONE_NUMBER_ID);
    const body = replies[0]!.body as { type: string; interactive: { type: string; action: { buttons: { reply: { id: string; title: string } }[] } } };
    expect(body.type).toBe('interactive');
    expect(body.interactive.type).toBe('button');
    expect(body.interactive.action.buttons.map((b) => b.reply.title)).toEqual(['Menu', 'My orders', 'Help']);

    // Meta redelivers the same wamid: stored once, answered once.
    const again = await post(signed);
    expect(again.statusCode).toBe(200);
    await drain();
    expect(repliesTo(UNKNOWN.waId)).toHaveLength(1);

    const inbound = await t.db.selectFrom('inbound_messages').select(['id', 'status']).where('wa_message_id', '=', 'wamid.AUDIT.HELLO1').execute();
    expect(inbound).toHaveLength(1);
    const outbound = await t.db.selectFrom('outbound_messages').select(['id', 'status']).where('to_wa_id', '=', UNKNOWN.waId).execute();
    expect(outbound).toHaveLength(1);
    expect(outbound[0]!.status).toBe('sent');

    // The unknown number now exists as a customer, keyed by E.164-without-plus.
    const customer = await t.db.selectFrom('customers').select(['wa_id']).where('wa_id', '=', UNKNOWN.waId).executeTakeFirst();
    expect(customer?.wa_id).toBe(UNKNOWN.waId);
  });
});
