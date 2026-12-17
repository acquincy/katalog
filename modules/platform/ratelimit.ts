/**
 * Token buckets - KATALOG.md §6.6, §13.6 rule 5, §5 (F20, F21).
 *
 *  - per sending number: 70 msg/s (18 for coexistence numbers), below Meta's 80/20
 *  - per recipient pair `pair:<phone_number_id>:<recipient>`: burst 3, refill 1 every 2 s
 *
 * `notify` (WP-03) owns the sender and chooses keys/configs; this module provides the mechanism.
 */
import type { Clock } from './clock.js';
import { systemClock } from './clock.js';

export interface BucketConfig {
  /** Maximum tokens (burst). */
  capacity: number;
  /** Tokens added per second (may be fractional: 0.5 = 1 every 2 s). */
  refillPerSec: number;
}

/** Presets from §6.6. */
export const BUCKETS = {
  perNumber: { capacity: 70, refillPerSec: 70 },
  perCoexistenceNumber: { capacity: 18, refillPerSec: 18 },
  perRecipientPair: { capacity: 3, refillPerSec: 0.5 },
} as const satisfies Record<string, BucketConfig>;

export const pairBucketKey = (phoneNumberId: string, recipient: string): string => `pair:${phoneNumberId}:${recipient}`;

export interface TakeResult {
  allowed: boolean;
  /** Tokens left after this take (floored). */
  remaining: number;
  /** When not allowed: how long until `cost` tokens are available. 0 when allowed. */
  retryAfterMs: number;
}

export interface RateLimiter {
  take(key: string, config: BucketConfig, cost?: number): Promise<TakeResult>;
}

interface BucketState {
  tokens: number;
  updatedMs: number;
}

export class InMemoryTokenBucket implements RateLimiter {
  readonly #buckets = new Map<string, BucketState>();
  constructor(private readonly clock: Clock = systemClock) {}

  async take(key: string, config: BucketConfig, cost = 1): Promise<TakeResult> {
    if (cost <= 0 || !Number.isFinite(cost)) throw new Error(`cost must be > 0, got ${cost}`);
    if (cost > config.capacity) throw new Error(`cost ${cost} exceeds bucket capacity ${config.capacity}`);
    const now = this.clock.now().getTime();
    const b = this.#buckets.get(key) ?? { tokens: config.capacity, updatedMs: now };
    const elapsedSec = Math.max(0, now - b.updatedMs) / 1000;
    b.tokens = Math.min(config.capacity, b.tokens + elapsedSec * config.refillPerSec);
    b.updatedMs = now;
    let result: TakeResult;
    if (b.tokens >= cost) {
      b.tokens -= cost;
      result = { allowed: true, remaining: Math.floor(b.tokens), retryAfterMs: 0 };
    } else {
      const missing = cost - b.tokens;
      result = { allowed: false, remaining: Math.floor(b.tokens), retryAfterMs: Math.ceil((missing / config.refillPerSec) * 1000) };
    }
    this.#buckets.set(key, b);
    return result;
  }
}

/**
 * Redis token bucket (atomic Lua script, shared by all worker instances). Implemented by WP-03.
 * State per key is a hash { t: tokens (fractional), u: last update ms }, expiring when idle.
 * Time comes from the injected clock (passed to the script), so tests and the simulator can move it.
 */
const TOKEN_BUCKET_LUA = `
local capacity = tonumber(ARGV[1])
local ratePerMs = tonumber(ARGV[2])
local now = tonumber(ARGV[3])
local cost = tonumber(ARGV[4])
local ttl = tonumber(ARGV[5])
local b = redis.call('HMGET', KEYS[1], 't', 'u')
local tokens = tonumber(b[1])
local updated = tonumber(b[2])
if tokens == nil or updated == nil then tokens = capacity; updated = now end
if now > updated then tokens = math.min(capacity, tokens + (now - updated) * ratePerMs); updated = now end
local allowed = 0
local retry = 0
if tokens >= cost then
  tokens = tokens - cost
  allowed = 1
else
  retry = math.ceil((cost - tokens) / ratePerMs)
end
redis.call('HSET', KEYS[1], 't', tostring(tokens), 'u', tostring(updated))
redis.call('PEXPIRE', KEYS[1], ttl)
return { allowed, tostring(tokens), retry }
`;

interface RedisEvalClient {
  eval(script: string, numKeys: number, ...args: Array<string | number>): Promise<unknown>;
  quit(): Promise<unknown>;
}

export class RedisTokenBucket implements RateLimiter {
  #client: Promise<RedisEvalClient> | undefined;
  constructor(
    readonly redisUrl: string,
    private readonly clock: Clock = systemClock,
    private readonly keyPrefix = 'rl:',
  ) {}

  #redis(): Promise<RedisEvalClient> {
    this.#client ??= import('ioredis').then(({ Redis }) => new Redis(this.redisUrl, { lazyConnect: false, maxRetriesPerRequest: 3 }) as unknown as RedisEvalClient);
    return this.#client;
  }

  async take(key: string, config: BucketConfig, cost = 1): Promise<TakeResult> {
    if (cost <= 0 || !Number.isFinite(cost)) throw new Error(`cost must be > 0, got ${cost}`);
    if (cost > config.capacity) throw new Error(`cost ${cost} exceeds bucket capacity ${config.capacity}`);
    const ratePerMs = config.refillPerSec / 1000;
    const ttlMs = Math.ceil((config.capacity / config.refillPerSec) * 1000) * 2 + 1_000;
    const r = await this.#redis();
    const res = (await r.eval(TOKEN_BUCKET_LUA, 1, this.keyPrefix + key, config.capacity, ratePerMs, this.clock.now().getTime(), cost, ttlMs)) as [
      number,
      string,
      number,
    ];
    return { allowed: Number(res[0]) === 1, remaining: Math.floor(Number(res[1])), retryAfterMs: Number(res[2]) };
  }

  async close(): Promise<void> {
    if (this.#client) await (await this.#client).quit();
    this.#client = undefined;
  }
}

/** redis(s):// -> RedisTokenBucket (shared across processes); memory:// -> InMemoryTokenBucket (dev, one process). */
export function createRateLimiterFromUrl(redisUrl: string, clock: Clock = systemClock): RateLimiter & { close?(): Promise<void> } {
  return redisUrl.startsWith('memory://') ? new InMemoryTokenBucket(clock) : new RedisTokenBucket(redisUrl, clock);
}
