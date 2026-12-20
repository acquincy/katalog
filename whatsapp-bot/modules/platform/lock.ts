/**
 * Per-key locks - KATALOG.md §13.6 rule 6, §6.9.
 *
 * Conversation serialisation uses a Postgres advisory lock inside the transaction (`advisoryXactLock`
 * in db.ts) - that is the authoritative lock for inbound processing. This interface is for other
 * per-key mutual exclusion in the app (e.g. a single scheduler leader, per-recipient send ordering).
 */

export interface LockOptions {
  /** Auto-release after this long (distributed impls); in-memory uses it as an acquire timeout. */
  ttlMs?: number;
}

export interface LockManager {
  /** Run `fn` while holding the lock for `key`. Callers for the same key run one at a time, FIFO. */
  withLock<T>(key: string, fn: () => Promise<T>, opts?: LockOptions): Promise<T>;
}

export class LockTimeoutError extends Error {
  constructor(key: string, ms: number) {
    super(`timed out after ${ms}ms waiting for lock "${key}"`);
    this.name = 'LockTimeoutError';
  }
}

/** Single-process lock: a promise chain per key. */
export class InMemoryLockManager implements LockManager {
  readonly #tails = new Map<string, Promise<void>>();

  async withLock<T>(key: string, fn: () => Promise<T>, opts: LockOptions = {}): Promise<T> {
    const prev = this.#tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((r) => (release = r));
    const tail = prev.then(() => mine);
    this.#tails.set(key, tail);
    try {
      if (opts.ttlMs !== undefined) {
        let timer: NodeJS.Timeout | undefined;
        await Promise.race([
          prev,
          new Promise<never>((_, rej) => {
            timer = setTimeout(() => rej(new LockTimeoutError(key, opts.ttlMs!)), opts.ttlMs);
          }),
        ]).finally(() => clearTimeout(timer));
      } else {
        await prev;
      }
      return await fn();
    } finally {
      release();
      if (this.#tails.get(key) === tail) this.#tails.delete(key);
    }
  }

  /** Number of keys with a holder or waiters (tests). */
  get activeKeys(): number {
    return this.#tails.size;
  }
}

/**
 * Redis lock (SET key token NX PX ttl + compare-and-delete). Not needed in week 1: the only
 * cross-process lock in the MVP is the Postgres advisory lock.
 * TODO(WP-17/WP-19, G7): implement with ioredis when a cross-process non-DB lock is required.
 */
export class RedisLockManager implements LockManager {
  constructor(readonly redisUrl: string) {}
  withLock<T>(_key: string, _fn: () => Promise<T>): Promise<T> {
    return Promise.reject(new Error('RedisLockManager not implemented yet (TODO WP-17/WP-19)'));
  }
}
