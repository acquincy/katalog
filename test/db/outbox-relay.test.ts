/**
 * Outbox relay + fan-out (KATALOG.md §6.9 "Outbox", §13.6 rule 9, §13.7 integration row "outbox relay").
 * At-least-once publishing, idempotent per (event_id, consumer), crash between publish and mark, ordering
 * per aggregate, lag alert. PGlite + in-memory queue; no Docker.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import {
  createLogger,
  createOutboxDispatcher,
  emitEvent,
  FakeClock,
  InMemoryConsumerLedger,
  InMemoryQueueSystem,
  newId,
  outboxJobId,
  QUEUES,
  relayOutboxOnce,
  type OutboxConsumer,
  type OutboxEnvelope,
  type OutboxEventType,
  type QueueSystem,
} from '@katalog/platform';
import { createTestDb, type TestDb } from '@katalog/test-helpers';

describe('outbox relay (§6.9)', () => {
  let t: TestDb;
  let shopId: string;
  let clock: FakeClock;
  let queues: InMemoryQueueSystem;
  let ledger: InMemoryConsumerLedger;
  let logs: string[];
  let logger: ReturnType<typeof createLogger>;

  beforeAll(async () => {
    t = await createTestDb({ seed: true });
    shopId = t.seeded!.shops.AMK!;
  });
  afterAll(async () => t?.close());
  beforeEach(async () => {
    // Mark everything from previous tests as published so each test starts with an empty backlog.
    await t.db.updateTable('events').set({ published_at: sql`now()` }).where('published_at', 'is', null).execute();
    clock = new FakeClock();
    queues = new InMemoryQueueSystem(clock);
    ledger = new InMemoryConsumerLedger(clock);
    logs = [];
    logger = createLogger({ level: 'debug', service: 'worker' }, { write: (s: string) => void logs.push(s) });
  });

  const emit = (type: OutboxEventType, aggregateId: string, payload: Record<string, string | number> = {}) =>
    t.db.transaction().execute((tx) => emitEvent(tx, { type, shopId, aggregateType: type.startsWith('product') ? 'product' : 'order', aggregateId, payload }));

  /** A consumer that records what it handled; `failTimes` makes the first N calls for an event throw. */
  const recorder = (name: string, types: OutboxEventType[], failTimes: Record<number, number> = {}) => {
    const handled: OutboxEnvelope[] = [];
    const calls: number[] = [];
    const c: OutboxConsumer = {
      name,
      types,
      async handle(evt) {
        calls.push(evt.seq);
        if ((failTimes[evt.seq] ?? 0) > 0) {
          failTimes[evt.seq]!--;
          throw new Error(`${name} transient failure on ${evt.seq}`);
        }
        handled.push(evt);
      },
    };
    return { c, handled, calls };
  };

  const wire = (consumers: OutboxConsumer[], q: QueueSystem = queues) =>
    q.process<OutboxEnvelope>(QUEUES.outboxRelay, createOutboxDispatcher({ db: t.db, logger, ledger, consumers: () => consumers }));
  const relay = (opts = {}) => relayOutboxOnce({ db: t.db, queues, logger }, opts);
  const unpublished = async () =>
    (await t.db.selectFrom('events').select('id').where('published_at', 'is', null).orderBy('id').execute()).map((r) => r.id);

  it('publishes unpublished events in id order with jobId = evt-<id>, marks them, and is a no-op on re-run', async () => {
    const order = newId();
    const a = await emit('order.created', order, { code: 'KT-4821' });
    const b = await emit('order.confirmed', order, { code: 'KT-4821' });
    const c = await emit('product.updated', newId(), { code: 'P12' });

    expect(await relay()).toMatchObject({ published: 3, lagMs: null });
    expect(queues.jobs(QUEUES.outboxRelay).map((j) => j.id)).toEqual([a.seq, b.seq, c.seq].map(outboxJobId));
    const env = queues.jobs(QUEUES.outboxRelay)[0]!.data as OutboxEnvelope;
    expect(env).toMatchObject({ v: 1, seq: a.seq, eventId: a.eventId, type: 'order.created', shopId, aggregateType: 'order', aggregateId: order, payload: { code: 'KT-4821' } });
    expect(await unpublished()).toEqual([]);

    expect(await relay()).toMatchObject({ published: 0 });
    expect(queues.jobs(QUEUES.outboxRelay)).toHaveLength(3);
  });

  it('respects the batch size and drains the backlog over several runs', async () => {
    for (let i = 0; i < 5; i++) await emit('product.updated', newId());
    expect((await relay({ batchSize: 2 })).published).toBe(2);
    expect((await relay({ batchSize: 2 })).published).toBe(2);
    expect((await relay({ batchSize: 2 })).published).toBe(1);
    expect(await unpublished()).toEqual([]);
  });

  it('fans out to consumers by type; each consumer handles each event once (duplicate jobs, re-runs)', async () => {
    const orders = recorder('payments.issue_account', ['order.confirmed']);
    const notify = recorder('notify.order_updates', ['order.created', 'order.confirmed']);
    wire([orders.c, notify.c]);
    const id = newId();
    const e1 = await emit('order.created', id);
    const e2 = await emit('order.confirmed', id);
    await relay();
    await queues.drain();
    expect(orders.handled.map((e) => e.seq)).toEqual([e2.seq]);
    expect(notify.handled.map((e) => e.seq)).toEqual([e1.seq, e2.seq]);

    // The same event delivered again (e.g. Redis lost the completed job and the relay re-sent it).
    const env = queues.jobs(QUEUES.outboxRelay)[1]!.data as OutboxEnvelope;
    await queues.add(QUEUES.outboxRelay, env.type, env, { jobId: 'redelivered-evt' });
    await queues.drain();
    expect(orders.calls).toEqual([e2.seq]);
    expect(notify.calls).toEqual([e1.seq, e2.seq]);
  });

  it('crash between publish and mark: rows stay unpublished, the re-run republishes, consumers still run once', async () => {
    const c = recorder('c', ['order.created', 'order.confirmed']);
    const id = newId();
    const e1 = await emit('order.created', id);
    const e2 = await emit('order.confirmed', id);

    await expect(
      relay({
        beforeMarkPublished: async () => {
          throw new Error('process killed');
        },
      }),
    ).rejects.toThrow('process killed');
    expect(await unpublished()).toEqual([e1.seq, e2.seq]); // published_at rolled back
    expect(queues.jobs(QUEUES.outboxRelay)).toHaveLength(2); // but the jobs were already handed to the queue

    // Same queue (jobs still known): the re-run is deduplicated by jobId.
    expect((await relay()).published).toBe(2);
    expect(queues.jobs(QUEUES.outboxRelay)).toHaveLength(2);
    expect(await unpublished()).toEqual([]);

    // Worst case: the queue had already run and forgotten the jobs -> consumers see the event twice;
    // the (event_id, consumer) ledger makes the second delivery a no-op.
    wire([c.c]);
    await queues.drain();
    const second = new InMemoryQueueSystem(clock);
    wire([c.c], second);
    for (const j of queues.jobs(QUEUES.outboxRelay)) await second.add(QUEUES.outboxRelay, j.name, j.data, { jobId: j.id });
    await second.drain();
    expect(c.handled.map((e) => e.seq)).toEqual([e1.seq, e2.seq]);
    expect(c.calls).toEqual([e1.seq, e2.seq]);
  });

  it('enqueue failure: transaction rolls back, attempts is bumped on the failing event, error surfaces', async () => {
    const e = await emit('product.created', newId());
    const broken: QueueSystem = {
      add: async () => {
        throw new Error('redis down');
      },
      process: () => undefined,
      close: async () => undefined,
    };
    await expect(relayOutboxOnce({ db: t.db, queues: broken, logger })).rejects.toThrow('redis down');
    const row = await t.db.selectFrom('events').select(['published_at', 'attempts']).where('id', '=', e.seq).executeTakeFirstOrThrow();
    expect(row).toEqual({ published_at: null, attempts: 1 });
    expect(logs.join('\n')).toContain('"evt":"outbox.relay.failed"');
  });

  it('ordering per aggregate: a retried earlier event is never overtaken by a later one; other aggregates flow', async () => {
    const A = newId();
    const B = newId();
    const a1 = await emit('order.created', A);
    const b1 = await emit('order.created', B);
    const a2 = await emit('order.confirmed', A);
    const b2 = await emit('order.confirmed', B);
    const c = recorder('ordered', ['order.created', 'order.confirmed'], { [a1.seq]: 2 }); // a1 fails twice
    wire([c.c]);
    await relay();

    await queues.runDue();
    // a1 failed, a2 deferred behind it; aggregate B is unaffected.
    expect(c.handled.map((e) => e.seq)).toEqual([b1.seq, b2.seq]);
    expect(logs.join('\n')).toContain('"evt":"outbox.consumer.deferred"');

    for (let i = 0; i < 6; i++) {
      clock.advance(10_000);
      await queues.runDue();
    }
    expect(c.handled.map((e) => e.seq)).toEqual([b1.seq, b2.seq, a1.seq, a2.seq]);
    const forA = c.handled.filter((e) => e.aggregateId === A).map((e) => e.type);
    expect(forA).toEqual(['order.created', 'order.confirmed']);
    expect(queues.deadLetters).toHaveLength(0);
  });

  it('ordering guard gives up after the window when the predecessor marker is lost (bounded stall, logged)', async () => {
    const A = newId();
    const a1 = await emit('order.created', A);
    const a2 = await emit('order.confirmed', A);
    // a1 was published 10 minutes ago and its ledger entry is gone (e.g. Redis flushed).
    await t.db.updateTable('events').set({ published_at: sql`now() - interval '10 minutes'` }).where('id', '=', a1.seq).execute();
    const c = recorder('late', ['order.created', 'order.confirmed']);
    wire([c.c]);
    await relay(); // publishes only a2
    await queues.drain();
    expect(c.handled.map((e) => e.seq)).toEqual([a2.seq]);
    expect(logs.join('\n')).toContain('"evt":"outbox.order_guard.expired"');
  });

  it('a failing consumer does not block or repeat the others; only it is retried', async () => {
    const ok = recorder('ok', ['inventory.low']);
    const id = newId();
    const e = await emit('inventory.low', id);
    const flakyFail = recorder('flaky', ['inventory.low'], { [e.seq]: 1 });
    wire([ok.c, flakyFail.c]);
    await relay();
    await queues.runDue();
    expect(ok.calls).toEqual([e.seq]);
    expect(flakyFail.handled).toHaveLength(0);
    clock.advance(5_000);
    await queues.runDue();
    expect(ok.calls).toEqual([e.seq]); // not re-run
    expect(flakyFail.handled.map((x) => x.seq)).toEqual([e.seq]);
  });

  it('alerts when the oldest unpublished event is older than 60 s (§6.9)', async () => {
    const e1 = await emit('product.updated', newId());
    const e2 = await emit('product.updated', newId());
    await t.db.updateTable('events').set({ created_at: sql`now() - interval '2 minutes'` }).where('id', 'in', [e1.seq, e2.seq]).execute();
    const r = await relay({ batchSize: 1 });
    expect(r.published).toBe(1);
    expect(r.lagMs).toBeGreaterThan(60_000);
    expect(logs.join('\n')).toContain('"evt":"outbox.lag"');
  });

  it('rejects a job that is not a v1 envelope', async () => {
    wire([]);
    await queues.add(QUEUES.outboxRelay, 'junk', { hello: 'world' }, { jobId: 'junk' });
    await queues.runDue();
    expect(queues.jobs(QUEUES.outboxRelay).find((j) => j.id === 'junk')?.lastError).toMatch(/not a v1 OutboxEnvelope/);
  });
});
