/**
 * Webhook -> wa-status queue -> forward-only update of outbound_messages (KATALOG.md §6.8.1 steps 16-17,
 * §6.9 status callbacks incl. the "status arrives before the wamid is stored" retry, then orphan log).
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createLogger, FakeClock, InMemoryQueueSystem, QUEUES, testConfig, toJsonb } from '@katalog/platform';
import { signBody } from '@katalog/wa';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../web/app.js';
import { registerWaStatus } from './handlers/wa-status.js';

const config = testConfig();
const fixtureRaw = (name: string) => readFileSync(new URL(`../../test/fixtures/meta/${name}.json`, import.meta.url), 'utf8');
const wamidIn = (name: string, i = 0) =>
  (JSON.parse(fixtureRaw(name)) as { entry: Array<{ changes: Array<{ value: { statuses: Array<{ id: string }> } }> }> }).entry[0]!.changes[0]!.value.statuses[i]!.id;

describe('wa-status worker (§6.9)', () => {
  let t: TestDb;
  let app: FastifyInstance;
  const clock = new FakeClock();
  const queues = new InMemoryQueueSystem(clock);
  const logs: string[] = [];
  const logger = createLogger({ level: 'debug', service: 'worker' }, { write: (s: string) => void logs.push(s) });

  beforeAll(async () => {
    t = await createTestDb();
    app = await buildApp({ config, db: t.db, queues, logger, clock });
    await app.ready();
    registerWaStatus({ config, db: t.db, queues, logger, clock });
  });
  afterAll(async () => {
    await app?.close();
    await t?.close();
  });

  const postFixture = async (name: string) => {
    const raw = fixtureRaw(name);
    const r = await app.inject({ method: 'POST', url: '/webhooks/whatsapp', payload: raw, headers: { 'content-type': 'application/json', 'x-hub-signature-256': signBody(raw, config.WA_APP_SECRET) } });
    expect(r.statusCode).toBe(200);
  };
  const insertOutbound = (wamid: string, key: string) =>
    t.db
      .insertInto('outbound_messages')
      .values({ phone_number_id: '100000000000001', to_wa_id: '2348031234567', intent: 'product_card', mode: 'session', idempotency_key: key, payload: toJsonb({}), wa_message_id: wamid, status: 'sent', status_rank: 1 })
      .execute();
  const outbound = (wamid: string) => t.db.selectFrom('outbound_messages').selectAll().where('wa_message_id', '=', wamid).executeTakeFirstOrThrow();

  it('sent/delivered/read from the webhook land as read with pricing', async () => {
    const wamid = wamidIn('statuses-sent-delivered-read');
    await insertOutbound(wamid, 'AMK-P12:product_card:v1');
    await postFixture('statuses-sent-delivered-read');
    await queues.runDue();
    expect(await outbound(wamid)).toMatchObject({ status: 'read', status_rank: 3, pricing_category: 'service', billable: true });
  });

  it('a status that beats the wamid retries, then applies once the sender stores the wamid', async () => {
    const wamid = wamidIn('status-failed');
    await postFixture('status-failed');
    await queues.runDue();
    const job = queues.jobs(QUEUES.waStatus).find((j) => j.id === `${wamid}:failed`)!;
    expect(job).toMatchObject({ state: 'waiting', attemptsMade: 1 });
    expect(job.lastError).toMatch(/no outbound_messages row/);

    await insertOutbound(wamid, 'KT-4821:order_card:v1');
    clock.advance(60_000);
    await queues.runDue();
    expect(await outbound(wamid)).toMatchObject({ status: 'failed', status_rank: 9, error_code: 131047 });
  });

  it('a delivery that fails after Graph accepted it is logged as an error with its code (recorded 131031)', async () => {
    const wamid = wamidIn('recorded-status-failed-account-locked');
    await insertOutbound(wamid, 'recorded:welcome');
    const before = logs.length;
    await postFixture('recorded-status-failed-account-locked');
    await queues.runDue();
    expect(await outbound(wamid)).toMatchObject({ status: 'failed', status_rank: 9, error_code: 131031 });
    const line = logs.slice(before).map((l) => JSON.parse(l) as Record<string, unknown>).find((l) => l.evt === 'wa.status.failed');
    expect(line).toMatchObject({ level: 'error', errorCode: 131031, action: 'pause_number', alert: true, page: true });
  });

  it('after the last attempt an orphan is logged, not dead-lettered', async () => {
    await queues.add(QUEUES.waStatus, 'st', { waMessageId: 'wamid.never-sent', phoneNumberId: '100000000000001', recipientWaId: null, recipientBsuid: null, status: 'delivered', timestamp: new Date().toISOString() }, { jobId: 'wamid.never-sent:delivered' });
    for (let i = 0; i < 8; i++) {
      await queues.runDue();
      clock.advance(120_000);
    }
    expect(queues.jobs(QUEUES.waStatus).find((j) => j.id === 'wamid.never-sent:delivered')).toMatchObject({ state: 'completed', attemptsMade: 6 });
    expect(queues.deadLetters).toHaveLength(0);
    expect(logs.join('\n')).toContain('"evt":"wa.status.orphan"');
  });
});
