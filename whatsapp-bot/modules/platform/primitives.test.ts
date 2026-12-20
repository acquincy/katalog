import { describe, expect, it } from 'vitest';
import { FakeClock, formatWatDateTime, formatWatTime, watDate } from './clock.js';
import { isOutboxEventType } from './outbox.js';
import { isFlagOn, resolveFlags } from './flags.js';
import { isUuidV7, newId, pseudonymize, uuidV7Time } from './ids.js';
import { InMemoryLockManager } from './lock.js';
import { BUCKETS, InMemoryTokenBucket, pairBucketKey } from './ratelimit.js';

describe('clock (§13.6 rule 10)', () => {
  it('displays UTC instants in WAT (UTC+1, no DST)', () => {
    const d = new Date('2026-12-17T13:05:00Z');
    expect(formatWatTime(d)).toBe('2:05pm');
    expect(formatWatDateTime(d)).toBe('17 Dec, 2:05pm');
    expect(watDate(new Date('2026-12-17T23:30:00Z'))).toBe('2026-12-18');
  });
  it('FakeClock only moves when told to', () => {
    const c = new FakeClock('2026-12-17T09:00:00Z');
    expect(c.now().toISOString()).toBe('2026-12-17T09:00:00.000Z');
    c.advanceHours(24);
    expect(c.now().toISOString()).toBe('2026-12-18T09:00:00.000Z');
  });
});

describe('ids (§7.1)', () => {
  it('generates time-ordered UUIDv7', () => {
    const a = newId();
    const b = newId();
    expect(isUuidV7(a)).toBe(true);
    expect(a < b).toBe(true);
    expect(Math.abs(uuidV7Time(a).getTime() - Date.now())).toBeLessThan(5_000);
  });
  it('pseudonymizes with a keyed hash', () => {
    const k = '1'.repeat(64);
    expect(pseudonymize(k, '2348031234567')).toHaveLength(16);
    expect(pseudonymize(k, '2348031234567')).toBe(pseudonymize(k, '2348031234567'));
    expect(pseudonymize('2'.repeat(64), '2348031234567')).not.toBe(pseudonymize(k, '2348031234567'));
  });
});

describe('token bucket (§6.6)', () => {
  it('per-recipient pair: burst 3, then 1 every 2 s', async () => {
    const clock = new FakeClock();
    const tb = new InMemoryTokenBucket(clock);
    const key = pairBucketKey('100000000000001', '2348031234567');
    for (let i = 0; i < 3; i++) expect((await tb.take(key, BUCKETS.perRecipientPair)).allowed).toBe(true);
    const denied = await tb.take(key, BUCKETS.perRecipientPair);
    expect(denied).toMatchObject({ allowed: false, retryAfterMs: 2000 });
    clock.advance(2000);
    expect((await tb.take(key, BUCKETS.perRecipientPair)).allowed).toBe(true);
    expect((await tb.take(key, BUCKETS.perRecipientPair)).allowed).toBe(false);
  });
  it('per number: 70/s', async () => {
    const tb = new InMemoryTokenBucket(new FakeClock());
    let ok = 0;
    for (let i = 0; i < 100; i++) if ((await tb.take('num:1', BUCKETS.perNumber)).allowed) ok++;
    expect(ok).toBe(70);
  });
});

describe('lock', () => {
  it('serialises callers per key and frees the key afterwards', async () => {
    const locks = new InMemoryLockManager();
    const log: string[] = [];
    const slow = (tag: string, ms: number) =>
      locks.withLock('conv:1', async () => {
        log.push(`${tag}:start`);
        await new Promise((r) => setTimeout(r, ms));
        log.push(`${tag}:end`);
      });
    await Promise.all([slow('a', 20), slow('b', 1), locks.withLock('conv:2', async () => void log.push('other'))]);
    expect(log.indexOf('a:end')).toBeLessThan(log.indexOf('b:start'));
    expect(locks.activeKeys).toBe(0);
  });
  it('releases the lock when fn throws', async () => {
    const locks = new InMemoryLockManager();
    await expect(locks.withLock('k', async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await expect(locks.withLock('k', async () => 42)).resolves.toBe(42);
  });
});

describe('feature flags (§13.6 rule 11)', () => {
  it('per-shop override -> global default -> off; kill switches are global only', () => {
    const global = { llm_caption_fallback: true, pause_llm: false };
    expect(isFlagOn('llm_caption_fallback', {}, global)).toBe(true);
    expect(isFlagOn('llm_caption_fallback', { llm_caption_fallback: false }, global)).toBe(false);
    expect(isFlagOn('checkout_flow_v2', null, global)).toBe(false);
    expect(isFlagOn('pause_llm', { pause_llm: true }, global)).toBe(false);
    expect(resolveFlags({ monnify_rail: true }, global).monnify_rail).toBe(true);
  });
});

describe('outbox event types (§0.9)', () => {
  it('accepts exactly the naming-contract list', () => {
    expect(isOutboxEventType('order.confirmed')).toBe(true);
    expect(isOutboxEventType('message.failed')).toBe(false);
  });
});
