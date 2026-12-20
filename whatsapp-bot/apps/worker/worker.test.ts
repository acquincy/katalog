import { describe, expect, it } from 'vitest';
import { FakeClock, InMemoryQueueSystem, outboundQueueName, QUEUES, silentLogger, testConfig, type Db } from '@katalog/platform';
import { registerHandlers } from './handlers/index.js';
import { startSweepers, SWEEPERS } from './sweepers.js';

describe('apps/worker wiring (§13.2)', () => {
  const clock = new FakeClock();
  const config = testConfig();
  const deps = { config, db: {} as Db, queues: new InMemoryQueueSystem(clock), logger: silentLogger, clock };

  it('registers a consumer for inbound, outbound-<number>, payments, outbox-relay and wa-status', async () => {
    registerHandlers(deps);
    const placeholders: string[] = []; // WP-04 (inbound) and WP-05 (payments) replaced their placeholders
    const outboundQ = outboundQueueName(config.WA_PHONE_NUMBER_ID);
    for (const q of [...placeholders, QUEUES.inbound, QUEUES.payments, outboundQ, QUEUES.outboxRelay, QUEUES.waStatus]) {
      await deps.queues.add(q, 'probe', {}, { jobId: `probe-${q}` });
    }
    await deps.queues.runDue();
    const jobs = deps.queues.jobs();
    expect(jobs).toHaveLength(5);
    // placeholders throw NotImplementedError -> each job failed its first attempt and is waiting to retry
    for (const j of jobs.filter((x) => placeholders.includes(x.queue))) expect(j.lastError).toMatch(/not implemented yet \(owner: WP-0\d|WP-1\d\)/);
    // WP-02 handlers are real: a junk probe is rejected by validation, not by a placeholder
    expect(jobs.find((x) => x.queue === QUEUES.outboxRelay)?.lastError).toMatch(/not a v1 OutboxEnvelope/);
    expect(jobs.find((x) => x.queue === QUEUES.waStatus)?.lastError).toBeDefined();
    // WP-04 inbound handler is real: a junk probe never reaches a placeholder
    expect(jobs.find((x) => x.queue === QUEUES.inbound)?.lastError ?? '').not.toMatch(/not implemented yet/);
    // WP-05 payments handler is real: a probe without provider/reference is logged and dropped (not retried)
    expect(jobs.find((x) => x.queue === QUEUES.payments)).toMatchObject({ state: 'completed' });
    // WP-03 outbound handler is real: a probe without outboundMessageId is logged and skipped (not retried)
    expect(jobs.find((x) => x.queue === outboundQ)).toMatchObject({ state: 'completed' });
  });

  it('declares the §6.9 sweepers with their schedules', async () => {
    const byName = Object.fromEntries(SWEEPERS.map((s) => [s.name, s.everyMs]));
    expect(byName).toMatchObject({
      'requeue-unprocessed': 60_000,
      'expire-reservations': 30_000,
      'expire-orders': 60_000,
      'expiring-reminders': 300_000,
      'refresh-wa-media': 86_400_000,
      'reconcile-payments': 600_000,
    });
    const h = startSweepers(deps);
    await h.tickAll();
    h.stop();
  });
});
