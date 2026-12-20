/**
 * RedisTokenBucket (WP-03) against REAL Redis 7: same semantics as InMemoryTokenBucket (§5.2 buckets).
 * SKIPPED when Redis is unreachable (docker compose up -d redis). Override with TEST_REDIS_URL.
 */
import { describe, expect, it } from 'vitest';
import { FakeClock, newId, RedisTokenBucket } from '@katalog/platform';
import { tcpReachable, TEST_REDIS_URL } from '@katalog/test-helpers';

const redisUp = await tcpReachable(TEST_REDIS_URL);

describe.skipIf(!redisUp)('RedisTokenBucket (real Redis)', () => {
  it('allows capacity, refuses the next with retryAfter, and refills with time', async () => {
    const clock = new FakeClock();
    const rl = new RedisTokenBucket(TEST_REDIS_URL, clock, `rl-test:${newId()}:`);
    try {
      const cfg = { capacity: 3, refillPerSec: 0.5 };
      for (let i = 0; i < 3; i++) expect((await rl.take('pair', cfg)).allowed).toBe(true);
      const denied = await rl.take('pair', cfg);
      expect(denied.allowed).toBe(false);
      expect(denied.retryAfterMs).toBeGreaterThan(1_900);
      expect(denied.retryAfterMs).toBeLessThanOrEqual(2_000);
      clock.advance(2_000);
      expect((await rl.take('pair', cfg)).allowed).toBe(true);
      expect((await rl.take('pair', cfg)).allowed).toBe(false);
    } finally {
      await rl.close();
    }
  });
});
