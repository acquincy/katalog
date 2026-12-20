/**
 * WP-02 contract tests: recorded-shape Meta payloads -> real ingress (signature, parse, insert, enqueue) ->
 * stored row + parsed type (KATALOG.md §13.7.2, §13.6 rules 3-4, §6.9, §5.1 F28/F30-F31, §10.3).
 * PGlite + in-memory queue + Fastify inject; no Docker.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { createLogger, FakeClock, InMemoryQueueSystem, QUEUES, testConfig, type QueueSystem } from '@katalog/platform';
import {
  normalizeStoredInbound,
  REDACTED,
  requeueUnprocessed,
  signBody,
  type InboundJobData,
  type NormalizedInbound,
  type StatusJobData,
} from '@katalog/wa';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../../apps/web/app.js';

const config = testConfig();
const SECRET = config.WA_APP_SECRET;
const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/meta/${name}.json`, import.meta.url), 'utf8'));

interface Harness {
  t: TestDb;
  app: FastifyInstance;
  queues: InMemoryQueueSystem;
  logs: string[];
}

async function harness(queuesOverride?: QueueSystem): Promise<Harness> {
  const t = await createTestDb();
  const clock = new FakeClock();
  const queues = new InMemoryQueueSystem(clock);
  const logs: string[] = [];
  const logger = createLogger({ level: 'debug', service: 'web' }, { write: (s: string) => void logs.push(s) });
  const app = await buildApp({ config, db: t.db, queues: queuesOverride ?? queues, logger, clock });
  await app.ready();
  return { t, app, queues, logs };
}

const post = (app: FastifyInstance, body: unknown, opts: { signature?: string | null; raw?: string } = {}) => {
  const raw = opts.raw ?? JSON.stringify(body);
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (opts.signature !== null) headers['x-hub-signature-256'] = opts.signature ?? signBody(raw, SECRET);
  return app.inject({ method: 'POST', url: '/webhooks/whatsapp', payload: raw, headers });
};

const rows = (t: TestDb) => t.db.selectFrom('inbound_messages').selectAll().orderBy('received_at').orderBy('id').execute();

describe('GET /webhooks/whatsapp verification handshake (§6.4)', () => {
  let h: Harness;
  beforeAll(async () => (h = await harness()));
  afterAll(async () => {
    await h.app.close();
    await h.t.close();
  });

  it('echoes hub.challenge when mode=subscribe and the verify token matches', async () => {
    const r = await h.app.inject({
      method: 'GET',
      url: `/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(config.WA_VERIFY_TOKEN)}&hub.challenge=1158201444`,
    });
    expect(r.statusCode).toBe(200);
    expect(r.body).toBe('1158201444');
  });

  it.each([
    ['wrong token', `hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1`],
    ['wrong mode', `hub.mode=unsubscribe&hub.verify_token=${encodeURIComponent(config.WA_VERIFY_TOKEN)}&hub.challenge=1`],
    ['missing params', ''],
  ])('403 on %s, and never logs the token', async (_name, qs) => {
    const r = await h.app.inject({ method: 'GET', url: `/webhooks/whatsapp?${qs}` });
    expect(r.statusCode).toBe(403);
    expect(h.logs.join('\n')).not.toContain(config.WA_VERIFY_TOKEN);
  });
});

describe('POST /webhooks/whatsapp signature (§13.6 rule 4, §10.8)', () => {
  let h: Harness;
  beforeAll(async () => (h = await harness()));
  afterAll(async () => {
    await h.app.close();
    await h.t.close();
  });

  it('bad-signature fixture: 401, nothing stored, nothing enqueued, wa.sig_invalid logged without body or phone', async () => {
    const f = fixture('bad-signature') as { headers: Record<string, string>; body: unknown };
    const r = await post(h.app, f.body, { signature: f.headers['x-hub-signature-256']! });
    expect(r.statusCode).toBe(401);
    expect(await rows(h.t)).toHaveLength(0);
    expect(h.queues.jobs()).toHaveLength(0);
    const log = h.logs.join('\n');
    expect(log).toContain('"evt":"wa.sig_invalid"');
    expect(log).not.toContain('2348031234567');
    expect(log).not.toContain('AMK-P12');
    expect(log).not.toContain(SECRET);
  });

  it('401 for a missing header, a wrong secret and a body tampered after signing', async () => {
    const body = fixture('text-deeplink');
    const raw = JSON.stringify(body);
    expect((await post(h.app, body, { signature: null })).statusCode).toBe(401);
    expect((await post(h.app, body, { signature: signBody(raw, 'another-secret') })).statusCode).toBe(401);
    expect((await post(h.app, body, { raw: raw.replace('AMK-P12', 'AMK-P13'), signature: signBody(raw, SECRET) })).statusCode).toBe(401);
    expect(await rows(h.t)).toHaveLength(0);
  });

  it('verifies over the RAW bytes (whitespace and key order matter, not the parsed JSON)', async () => {
    const raw = JSON.stringify(fixture('text-deeplink'), null, 4);
    const r = await post(h.app, null, { raw, signature: signBody(raw, SECRET) });
    expect(r.statusCode).toBe(200);
    expect(await rows(h.t)).toHaveLength(1);
  });
});

/** Expected parse per fixture: stored type, enqueue/park, and the normalised fields that matter. */
const CASES: Array<{ fixture: string; storedType: string; status: 'received' | 'ignored'; expect?: Partial<NormalizedInbound> }> = [
  {
    fixture: 'text-deeplink',
    storedType: 'text',
    status: 'received',
    expect: { type: 'text', text: 'Hi! I want Ankara Gown [AMK-P12.7Q]', fromWaId: '2348031234567', fromBsuid: 'NG.1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d', profileName: 'Tunde', phoneNumberId: '100000000000001', contextWamid: null },
  },
  {
    fixture: 'recorded-text-hi',
    storedType: 'text',
    status: 'received',
    expect: { type: 'text', text: 'hi', fromWaId: '2348031234567', fromBsuid: 'NG.1000000000000001', profileName: 'Tunde', phoneNumberId: '100000000000001' },
  },
  {
    fixture: 'interactive-button-reply',
    storedType: 'interactive',
    status: 'received',
    expect: { type: 'interactive', interactiveType: 'button_reply', replyId: 'var:AMK-P12:V2', replyTitle: 'M' },
  },
  {
    fixture: 'interactive-list-reply',
    storedType: 'interactive',
    status: 'received',
    expect: { type: 'interactive', interactiveType: 'list_reply', replyId: 'prd:view:AMK-P11', replyTitle: 'Head Wrap', replyDescription: '₦5,000 · In stock' },
  },
  {
    fixture: 'image-caption',
    storedType: 'image',
    status: 'received',
    expect: {
      type: 'image',
      fromWaId: '2348030000001',
      profileName: 'Amaka Styles',
      text: 'Ankara gown 15k, sizes S M L, 10 in stock',
      media: { id: '1234567890123456', mimeType: 'image/jpeg', sha256: 'Q2hhbmdlTWVUb0FSZWFsSGFzaEZyb21UaGVEZXZOdW1iZXI=', caption: 'Ankara gown 15k, sizes S M L, 10 in stock' },
    },
  },
  {
    fixture: 'order-native-cart',
    storedType: 'order',
    status: 'received',
    expect: {
      type: 'order',
      order: {
        catalogId: '300000000000001',
        text: 'Please deliver to Yaba',
        items: [
          { productRetailerId: 'AMK-P12-V2', quantity: 2, currency: 'NGN' },
          { productRetailerId: 'AMK-P11-V1', quantity: 1, currency: 'NGN' },
        ],
      },
    },
  },
  {
    fixture: 'interactive-nfm-reply-checkout',
    storedType: 'nfm_reply',
    status: 'received',
    expect: {
      type: 'interactive',
      interactiveType: 'nfm_reply',
      flowToken: 'chk:KT-4821',
      flowResponse: { flow_token: 'chk:KT-4821', name: 'Tunde', area: 'Yaba', address: '12 Herbert Macaulay Way', phone: '08031234567' },
    },
  },
  {
    fixture: 'interactive-nfm-reply-pin',
    storedType: 'nfm_reply',
    status: 'received',
    expect: { type: 'interactive', interactiveType: 'nfm_reply', flowToken: 'pin:set', flowResponse: { flow_token: 'pin:set', pin: REDACTED, pin_confirm: REDACTED } },
  },
  { fixture: 'button-template-quick-reply', storedType: 'button', status: 'received', expect: { type: 'button', replyId: 'ord:confirm:KT-4821', replyTitle: 'Confirm ✅' } },
  {
    fixture: 'text-referral-ctwa',
    storedType: 'text',
    status: 'received',
    expect: { type: 'text', referral: expect.objectContaining({ source_type: 'ad', source_id: '120200000000000001', ctwa_clid: expect.any(String) }) as never },
  },
  {
    fixture: 'text-username-bsuid-only',
    storedType: 'text',
    status: 'received',
    expect: { type: 'text', fromWaId: null, fromBsuid: 'NG.5c4b3a2918f7e6d5c4b3a29180f7e6d5', profileName: 'Chi' },
  },
  { fixture: 'unsupported-message', storedType: 'unsupported', status: 'received', expect: { type: 'unsupported', errors: [{ code: 131051, title: 'Message type unknown', message: 'Message type unknown' }] } },
  { fixture: 'malformed-interactive', storedType: 'interactive', status: 'ignored' },
];

describe('POST /webhooks/whatsapp - every accepted payload type (§13.7.2)', () => {
  let h: Harness;
  beforeAll(async () => (h = await harness()));
  afterAll(async () => {
    await h.app.close();
    await h.t.close();
  });
  beforeEach(async () => {
    await h.t.db.deleteFrom('inbound_messages').execute();
  });

  it.each(CASES)('$fixture -> stored as $storedType ($status)', async (c) => {
    const body = fixture(c.fixture) as { entry: Array<{ changes: Array<{ value: { messages: Array<{ id: string }> } }> }> };
    const wamid = body.entry[0]!.changes[0]!.value.messages[0]!.id;
    const jobsBefore = h.queues.jobs(QUEUES.inbound).length;

    const r = await post(h.app, body);
    expect(r.statusCode).toBe(200);

    const stored = await rows(h.t);
    expect(stored).toHaveLength(1);
    const row = stored[0]!;
    expect(row).toMatchObject({ wa_message_id: wamid, phone_number_id: '100000000000001', type: c.storedType, status: c.status });
    const newJobs = h.queues.jobs(QUEUES.inbound).slice(jobsBefore);

    if (c.status === 'received') {
      expect(row.error).toBeNull();
      expect(newJobs).toHaveLength(1);
      expect(newJobs[0]).toMatchObject({ id: wamid, name: 'msg' });
      const data = newJobs[0]!.data as InboundJobData;
      expect(data).toMatchObject({ id: row.id, waMessageId: wamid });
      expect(data.traceId).toMatch(/^[0-9a-f]{32}$/);
      // The worker (WP-04) rebuilds the same normalised message from the stored row.
      const n = normalizeStoredInbound(row);
      expect(n).toMatchObject({ ...c.expect, waMessageId: wamid, inboundId: row.id, traceId: data.traceId });
      expect(n.waTimestamp).toBeInstanceOf(Date);
      expect(n.waTimestamp.getTime()).toBe(new Date(row.wa_timestamp).getTime());
    } else {
      expect(row.error).toMatch(/^parse_error: /);
      expect(newJobs).toHaveLength(0); // parked, never processed until the schema is fixed
    }
  });

  it('PIN Flow: the PIN never reaches inbound_messages.payload (§10.3)', async () => {
    await post(h.app, fixture('interactive-nfm-reply-pin'));
    const [row] = await rows(h.t);
    const stored = JSON.stringify(row!.payload);
    expect(stored).not.toContain('4826');
    expect(stored).toContain('pin:set');
  });

  it('checkout Flow: delivery fields are kept (only PIN-named keys are redacted)', async () => {
    await post(h.app, fixture('interactive-nfm-reply-checkout'));
    const [row] = await rows(h.t);
    expect(JSON.stringify(row!.payload)).toContain('Herbert Macaulay');
  });

  it('native cart: catalog item_price is not carried into the normalised message (F13, §13.6 rule 1)', async () => {
    await post(h.app, fixture('order-native-cart'));
    const n = normalizeStoredInbound((await rows(h.t))[0]!);
    expect(JSON.stringify(n.order)).not.toContain('item_price');
    expect(JSON.stringify(n.order)).not.toContain('15000');
  });

  it('logs wa.inbound.received with no phone number in clear', async () => {
    await post(h.app, fixture('text-deeplink'));
    const log = h.logs.join('\n');
    expect(log).toContain('"evt":"wa.inbound.received"');
    expect(log).not.toContain('2348031234567');
  });
});

describe('POST /webhooks/whatsapp - idempotency, statuses, parking, failure modes (§6.9)', () => {
  let h: Harness;
  beforeAll(async () => (h = await harness()));
  afterAll(async () => {
    await h.app.close();
    await h.t.close();
  });
  beforeEach(async () => {
    await h.t.db.deleteFrom('inbound_messages').execute();
  });

  it('duplicate delivery (twice in one batch, then the whole webhook again): one row, one job', async () => {
    const body = fixture('duplicate-delivery');
    const before = h.queues.jobs(QUEUES.inbound).length;
    expect((await post(h.app, body)).statusCode).toBe(200);
    expect((await post(h.app, body)).statusCode).toBe(200);
    expect(await rows(h.t)).toHaveLength(1);
    expect(h.queues.jobs(QUEUES.inbound).length - before).toBe(1);
  });

  it('statuses: one wa-status job per (wamid, status), nothing stored in inbound_messages, redelivery deduped', async () => {
    const body = fixture('statuses-sent-delivered-read');
    await post(h.app, body);
    await post(h.app, body);
    expect(await rows(h.t)).toHaveLength(0);
    const jobs = h.queues.jobs(QUEUES.waStatus).filter((j) => (j.data as StatusJobData).waMessageId.includes('OUT00001'));
    expect(jobs.map((j) => (j.data as StatusJobData).status)).toEqual(['sent', 'delivered', 'read']);
    expect(jobs[0]!.id).toMatch(/^wamid\..+:sent$/);
    expect(jobs[1]!.data).toMatchObject({ recipientWaId: '2348031234567', pricing: { billable: true, category: 'service', pricingModel: 'PMP' } });
  });

  it('failed status carries its error code into the job', async () => {
    await post(h.app, fixture('status-failed'));
    const j = h.queues.jobs(QUEUES.waStatus).find((x) => (x.data as StatusJobData).status === 'failed');
    expect(j?.data).toMatchObject({ status: 'failed', errors: [{ code: 131047 }] });
  });

  it('non-message field (template_category_update): parked as ignored, answered 200, never enqueued', async () => {
    const body = fixture('field-template-category-update');
    expect((await post(h.app, body)).statusCode).toBe(200);
    expect((await post(h.app, body)).statusCode).toBe(200); // redelivery deduped by content hash
    const stored = await rows(h.t);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ type: 'field:template_category_update', status: 'ignored', error: 'unhandled_field' });
    expect(stored[0]!.wa_message_id).toMatch(/^field:template_category_update:[0-9a-f]{64}$/);
  });

  it('unknown envelope and non-JSON bodies: parked with parse_error, answered 200 (Meta must not retry forever)', async () => {
    expect((await post(h.app, { object: 'page', entry: [] })).statusCode).toBe(200);
    const raw = 'this is not json';
    expect((await post(h.app, null, { raw, signature: signBody(raw, SECRET) })).statusCode).toBe(200);
    const stored = await rows(h.t);
    expect(stored).toHaveLength(2);
    for (const r of stored) {
      expect(r).toMatchObject({ type: 'unparsed', status: 'ignored', phone_number_id: 'unknown' });
      expect(r.error).toMatch(/^parse_error: /);
    }
  });

  it('a batch with good and bad messages stores both, enqueues only the good one', async () => {
    const good = (fixture('text-deeplink') as { entry: Array<{ changes: Array<{ value: { messages: unknown[] } }> }> });
    const bad = (fixture('malformed-interactive') as typeof good).entry[0]!.changes[0]!.value.messages[0];
    good.entry[0]!.changes[0]!.value.messages.push(bad);
    const before = h.queues.jobs(QUEUES.inbound).length;
    await post(h.app, good);
    const stored = await rows(h.t);
    expect(stored.map((r) => r.status).sort()).toEqual(['ignored', 'received']);
    expect(h.queues.jobs(QUEUES.inbound).length - before).toBe(0); // text-deeplink wamid already has a job from earlier tests
  });

  it('makes no business writes: only inbound_messages changes (§13.6 rule 4)', async () => {
    const count = async (table: 'customers' | 'conversations' | 'outbound_messages' | 'events' | 'orders') =>
      Number((await h.t.db.selectFrom(table).select((eb) => eb.fn.countAll().as('n')).executeTakeFirstOrThrow()).n);
    const tables = ['customers', 'conversations', 'outbound_messages', 'events', 'orders'] as const;
    const before = await Promise.all(tables.map(count));
    for (const c of CASES) await post(h.app, fixture(c.fixture));
    await post(h.app, fixture('statuses-sent-delivered-read'));
    expect(await Promise.all(tables.map(count))).toEqual(before);
    expect(new Set(h.queues.jobs().map((j) => j.queue))).toEqual(new Set([QUEUES.inbound, QUEUES.waStatus]));
  });

  it('acks fast: p99 of 60 single-message webhooks stays well under the 150 ms target (§13.2)', async () => {
    const base = fixture('text-deeplink') as { entry: Array<{ changes: Array<{ value: { messages: Array<{ id: string }> } }> }> };
    const times: number[] = [];
    for (let i = 0; i < 60; i++) {
      const b = structuredClone(base);
      b.entry[0]!.changes[0]!.value.messages[0]!.id = `wamid.latency.${i}`;
      const t0 = performance.now();
      const r = await post(h.app, b);
      times.push(performance.now() - t0);
      expect(r.statusCode).toBe(200);
    }
    times.sort((a, b) => a - b);
    const p99 = times[Math.ceil(times.length * 0.99) - 1]!;
    // PGlite in-process is slower than a pooled Postgres; this is a regression tripwire, the real gate is k6 (§13.7.5).
    expect(p99).toBeLessThan(150);
  });
});

describe('POST /webhooks/whatsapp - dependency failures (§6.4)', () => {
  it('DB down -> 503 so Meta retries', async () => {
    const h = await harness();
    await h.t.close(); // the only connection is gone
    const r = await post(h.app, fixture('text-deeplink'));
    expect(r.statusCode).toBe(503);
    expect(h.logs.join('\n')).toContain('"evt":"wa.webhook.ingest_failed"');
    await h.app.close();
  });

  it('status queue down -> 503 (statuses are not persisted anywhere else)', async () => {
    const failing: QueueSystem = {
      add: async () => {
        throw new Error('redis down');
      },
      process: () => undefined,
      close: async () => undefined,
    };
    const h = await harness(failing);
    expect((await post(h.app, fixture('statuses-sent-delivered-read'))).statusCode).toBe(503);
    await h.app.close();
    await h.t.close();
  });

  it('inbound queue down -> still 200; the row waits as received and requeue-unprocessed enqueues it (§6.4, §6.9)', async () => {
    let down = true;
    const clock = new FakeClock();
    const real = new InMemoryQueueSystem(clock);
    const flaky: QueueSystem = {
      add: (q, n, d, o) => (down ? Promise.reject(new Error('redis down')) : real.add(q, n, d, o)),
      process: (q, fn) => real.process(q, fn),
      close: () => real.close(),
    };
    const h = await harness(flaky);
    const r = await post(h.app, fixture('text-deeplink'));
    expect(r.statusCode).toBe(200);
    const [row] = await rows(h.t);
    expect(row).toMatchObject({ status: 'received' });
    expect(h.logs.join('\n')).toContain('"evt":"wa.inbound.enqueue_failed"');

    down = false;
    const logger = createLogger({ level: 'silent' });
    // Not yet 2 minutes old -> nothing to do.
    expect(await requeueUnprocessed({ db: h.t.db, queues: flaky, logger })).toEqual({ requeued: 0 });
    expect(await requeueUnprocessed({ db: h.t.db, queues: flaky, logger }, { olderThanSeconds: 0 })).toEqual({ requeued: 1 });
    expect(real.jobs(QUEUES.inbound)).toHaveLength(1);
    expect(real.jobs(QUEUES.inbound)[0]).toMatchObject({ id: row!.wa_message_id, data: { id: row!.id, waMessageId: row!.wa_message_id } });
    // The trace id recorded at ingress is reused.
    expect((real.jobs(QUEUES.inbound)[0]!.data as InboundJobData).traceId).toBe((row!.payload as { _katalog: { trace_id: string } })._katalog.trace_id);
    await h.app.close();
    await h.t.close();
  });
});

describe('ingress boundary (§13.6 rule 4, §13.3)', () => {
  it('modules/wa ingress and the route import nothing that could call Graph, an LLM, media or business modules', () => {
    for (const f of ['../../modules/wa/ingress.ts', '../../modules/wa/parse.ts', '../../modules/wa/redact.ts', '../../apps/web/routes/webhooks.whatsapp.ts']) {
      const src = readFileSync(new URL(f, import.meta.url), 'utf8');
      const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]!);
      for (const i of imports) {
        expect(i, `${f} imports ${i}`).toMatch(/^(node:crypto|kysely|zod|fastify|@katalog\/platform|@katalog\/wa|\.\/[a-z-]+\.js|\.\.\/app\.js)$/);
      }
    }
  });
});
