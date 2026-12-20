import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { FakeClock, InMemoryQueueSystem, silentLogger, testConfig } from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from './app.js';

describe('apps/web buildApp (§13.2)', () => {
  let t: TestDb;
  let app: FastifyInstance;
  beforeAll(async () => {
    t = await createTestDb();
    const clock = new FakeClock();
    app = await buildApp({ config: testConfig(), db: t.db, queues: new InMemoryQueueSystem(clock), logger: silentLogger, clock });
    // test-only route to observe the raw body capture used for HMAC checks
    app.post('/__echo-raw', async (req) => ({ raw: req.rawBody?.toString('utf8') ?? null, parsed: req.body ?? null }));
    await app.ready();
  });
  afterAll(async () => {
    await app?.close();
    await t?.close();
  });

  it('GET /healthz reports ok with the database reachable', async () => {
    const r = await app.inject({ method: 'GET', url: '/healthz' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ status: 'ok', db: true, env: 'dev' });
  });

  it('keeps the exact raw body bytes and parses JSON leniently', async () => {
    const payload = '{"object":"whatsapp_business_account", "entry":[]}';
    const r = await app.inject({ method: 'POST', url: '/__echo-raw', payload, headers: { 'content-type': 'application/json' } });
    expect(r.json()).toEqual({ raw: payload, parsed: { object: 'whatsapp_business_account', entry: [] } });
    const bad = await app.inject({ method: 'POST', url: '/__echo-raw', payload: '{not json', headers: { 'content-type': 'application/json' } });
    expect(bad.statusCode).toBe(200);
    expect(bad.json()).toEqual({ raw: '{not json', parsed: null });
  });

  it.each([
    // /webhooks/whatsapp is implemented by WP-02 (test/contract/wa-webhook.contract.test.ts)
    // /webhooks/paystack is implemented by WP-05 (test/contract/paystack-webhook.contract.test.ts)
    ['POST', '/flows/data-exchange', 'WP-12'],
    ['GET', '/s/7Q', 'WP-18'],
  ] as const)('%s %s is a 501 placeholder owned by %s', async (method, url, owner) => {
    const r = await app.inject({ method, url, ...(method === 'POST' ? { payload: {} } : {}) });
    expect(r.statusCode).toBe(501);
    expect(r.json()).toMatchObject({ error: 'not_implemented', owner });
  });
});
