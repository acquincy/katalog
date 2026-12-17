/**
 * Integration tests against REAL Postgres 16 and Redis 7 (docker compose up -d postgres redis).
 * They are reported as SKIPPED - not failed - when the services are unreachable (WP-01 acceptance).
 * Override targets with TEST_DATABASE_URL / TEST_REDIS_URL.
 */
import { describe, expect, it } from 'vitest';
import { sql } from 'kysely';
import { checkRedisPolicy, createPgDb, migrate, BullMqQueueSystem } from '@katalog/platform';
import { tcpReachable, TEST_DATABASE_URL, TEST_REDIS_URL } from '@katalog/test-helpers';

const pgUp = await tcpReachable(TEST_DATABASE_URL);
const redisUp = await tcpReachable(TEST_REDIS_URL);

describe.skipIf(!pgUp)('real PostgreSQL', () => {
  it('applies migrations and parses bigint kobo as numbers', async () => {
    const db = createPgDb(TEST_DATABASE_URL);
    try {
      await migrate(db);
      const r = await sql<{ k: number }>`select 3500000::bigint as k`.execute(db);
      expect(r.rows[0]!.k).toBe(3_500_000);
    } finally {
      await db.destroy();
    }
  });
});

describe.skipIf(!redisUp)('real Redis', () => {
  it('runs with maxmemory-policy noeviction (§13.1)', async () => {
    expect(await checkRedisPolicy(TEST_REDIS_URL)).toBe('noeviction');
  });

  it('BullMQ queue delivers a job once per jobId', async () => {
    const qs = new BullMqQueueSystem({ redisUrl: TEST_REDIS_URL, prefix: `katalog-test-${Date.now()}`, closeGraceMs: 2_000 });
    const seen: string[] = [];
    const done = new Promise<void>((resolve) => {
      qs.process<{ n: string }>('inbound', async (job) => {
        seen.push(job.data.n);
        resolve();
      });
    });
    await qs.add('inbound', 'msg', { n: 'a' }, { jobId: 'wamid.TEST:1' });
    await qs.add('inbound', 'msg', { n: 'dup' }, { jobId: 'wamid.TEST:1' });
    await done;
    await new Promise((r) => setTimeout(r, 300));
    await qs.close();
    expect(seen).toEqual(['a']);
  });
});
