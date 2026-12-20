import { describe, expect, it } from 'vitest';
import { FakeClock } from './clock.js';
import { backoffDelayMs, InMemoryQueueSystem, outboundQueueName, QUEUES, retryPolicyFor } from './queue.js';
import { encodeJobId } from './queue-bullmq.js';

describe('InMemoryQueueSystem', () => {
  it('runs jobs FIFO and drops duplicate jobIds (§6.9 jobId = wa_message_id)', async () => {
    const q = new InMemoryQueueSystem(new FakeClock());
    const seen: string[] = [];
    q.process<{ n: string }>(QUEUES.inbound, async (job) => {
      seen.push(job.data.n);
    });
    await q.add(QUEUES.inbound, 'msg', { n: 'a' }, { jobId: 'wamid.A' });
    await q.add(QUEUES.inbound, 'msg', { n: 'a-dup' }, { jobId: 'wamid.A' });
    await q.add(QUEUES.inbound, 'msg', { n: 'b' }, { jobId: 'wamid.B' });
    expect(await q.drain()).toBe(2);
    expect(seen).toEqual(['a', 'b']);
  });

  it('holds delayed jobs until the clock reaches them', async () => {
    const clock = new FakeClock();
    const q = new InMemoryQueueSystem(clock);
    const seen: string[] = [];
    q.process<string>('sweepers', async (job) => void seen.push(job.data));
    await q.add('sweepers', 'expire', 'later', { delayMs: 60_000 });
    await q.add('sweepers', 'now', 'now');
    await q.runDue();
    expect(seen).toEqual(['now']);
    clock.advance(59_999);
    await q.runDue();
    expect(seen).toEqual(['now']);
    clock.advance(1);
    await q.runDue();
    expect(seen).toEqual(['now', 'later']);
  });

  it('retries with backoff and dead-letters after the last attempt (§6.9 inbound: 5 attempts)', async () => {
    const clock = new FakeClock();
    const q = new InMemoryQueueSystem(clock);
    let calls = 0;
    q.process(QUEUES.inbound, async () => {
      calls++;
      throw new Error('boom');
    });
    await q.add(QUEUES.inbound, 'msg', {}, { jobId: 'wamid.X' });
    await q.runDue();
    expect(calls).toBe(1);
    for (let i = 0; i < 10; i++) {
      clock.advance(60_000);
      await q.runDue();
    }
    expect(calls).toBe(5);
    expect(q.deadLetters).toHaveLength(1);
    expect(q.deadLetters[0]).toMatchObject({ id: 'wamid.X', attemptsMade: 5, error: 'boom' });
  });

  it('jobs enqueued by a handler run in the same drain when due', async () => {
    const q = new InMemoryQueueSystem(new FakeClock());
    const order: string[] = [];
    q.process('a', async () => {
      order.push('a');
      await q.add('b', 'x', null);
    });
    q.process('b', async () => void order.push('b'));
    await q.add('a', 'x', null);
    await q.drain();
    expect(order).toEqual(['a', 'b']);
  });

  it('refuses a second handler for the same queue', () => {
    const q = new InMemoryQueueSystem();
    q.process('x', async () => {});
    expect(() => q.process('x', async () => {})).toThrow(/already has a handler/);
  });
});

describe('retry policies (§6.9)', () => {
  it('exponential backoff is capped', () => {
    const p = retryPolicyFor(QUEUES.inbound);
    expect(p.attempts).toBe(5);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => backoffDelayMs(p.backoff, n))).toEqual([1000, 2000, 4000, 8000, 16000, 32000, 60000, 60000]);
  });

  it('outbound queues per number use the outbound policy with jitter within ±20%', () => {
    const name = outboundQueueName('100000000000001');
    expect(name).toBe('outbound-100000000000001');
    const p = retryPolicyFor(name);
    expect(p.attempts).toBe(8);
    const d = backoffDelayMs(p.backoff, 20, () => 1);
    expect(d).toBeLessThanOrEqual(300_000 * 1.2);
    expect(backoffDelayMs(p.backoff, 1, () => 0)).toBe(1600);
  });

  it('BullMQ job ids never contain ":" and stay unique', () => {
    expect(encodeJobId('KT-4821:payment_details:v1')).toBe('KT-4821|payment_details|v1');
    expect(encodeJobId('a|b')).not.toBe(encodeJobId('a:b'));
    expect(encodeJobId('wamid.HBgM')).toBe('wamid.HBgM');
  });
});
