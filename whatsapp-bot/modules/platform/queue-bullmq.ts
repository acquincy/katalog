/**
 * BullMQ-backed QueueSystem - KATALOG.md §13.1, §13.2, §6.9.
 *
 * Redis must run with `maxmemory-policy noeviction` (§13.1) or BullMQ loses jobs; `checkRedisPolicy`
 * verifies it at boot. Job payloads are wrapped in a versioned envelope `{ v: 1, data }` (§13.8) and the
 * retry policy rides in the envelope so a custom backoff strategy can apply the §6.9 caps.
 *
 * BullMQ forbids ':' in queue names and (mostly) in custom job ids. Queue names are built with '-'
 * (`outboundQueueName`), and job ids containing ':' (e.g. outbound idempotency keys
 * `KT-4821:payment_details:v1`) are encoded reversibly with '|' (GATE: IDEA-WP-01-4).
 */
import { Queue, Worker, type Job as BullJob } from 'bullmq';
import {
  backoffDelayMs,
  retryPolicyFor,
  type AddResult,
  type JobHandler,
  type JobOptions,
  type ProcessOptions,
  type QueueSystem,
  type RetryPolicy,
} from './queue.js';

interface Envelope<T = unknown> {
  v: 1;
  data: T;
  retry: { attempts: number | null; backoff: RetryPolicy['backoff'] };
}

export const encodeJobId = (id: string): string => id.replace(/\|/g, '||').replace(/:/g, '|');

export interface BullMqQueueSystemOptions {
  redisUrl: string;
  /** Redis key prefix; default "katalog". */
  prefix?: string;
  /** Grace period for close() (§13.8: 30 s). */
  closeGraceMs?: number;
}

export class BullMqQueueSystem implements QueueSystem {
  readonly #queues = new Map<string, Queue>();
  readonly #workers: Worker[] = [];
  readonly #connection: { url: string; maxRetriesPerRequest: null };
  readonly #prefix: string;

  constructor(private readonly opts: BullMqQueueSystemOptions) {
    this.#connection = { url: opts.redisUrl, maxRetriesPerRequest: null };
    this.#prefix = opts.prefix ?? 'katalog';
  }

  #queue(name: string): Queue {
    let q = this.#queues.get(name);
    if (!q) {
      q = new Queue(name, { connection: this.#connection, prefix: this.#prefix });
      this.#queues.set(name, q);
    }
    return q;
  }

  async add<T>(queue: string, name: string, data: T, opts: JobOptions = {}): Promise<AddResult> {
    const retry = opts.retry ?? retryPolicyFor(queue);
    const finite = Number.isFinite(retry.attempts);
    const envelope: Envelope<T> = { v: 1, data, retry: { attempts: finite ? retry.attempts : null, backoff: retry.backoff } };
    const job = await this.#queue(queue).add(name, envelope, {
      ...(opts.jobId ? { jobId: encodeJobId(opts.jobId) } : {}),
      ...(opts.delayMs ? { delay: opts.delayMs } : {}),
      attempts: finite ? retry.attempts : Number.MAX_SAFE_INTEGER,
      backoff: { type: 'katalog' },
      removeOnComplete: { age: 7 * 24 * 3600 }, // keep ids for a week so duplicate adds stay deduped
      removeOnFail: false, // dead letters stay for the admin view (§6.6)
    });
    return { id: opts.jobId ?? job.id ?? '' };
  }

  process<T>(queue: string, handler: JobHandler<T>, opts: ProcessOptions = {}): void {
    const worker = new Worker(
      queue,
      async (job: BullJob<Envelope<T>>) => {
        const env = job.data;
        if (env?.v !== 1) throw new Error(`unsupported job envelope version ${String((env as { v?: unknown })?.v)}`);
        await handler({ id: job.id ?? '', queue, name: job.name, data: env.data, attemptsMade: job.attemptsMade });
      },
      {
        connection: this.#connection,
        prefix: this.#prefix,
        concurrency: opts.concurrency ?? 1,
        settings: {
          backoffStrategy: (attemptsMade: number, _type?: string, _err?: Error, job?: { data?: unknown }) => {
            const env = job?.data as Envelope | undefined;
            const policy = env?.retry?.backoff ?? retryPolicyFor(queue).backoff;
            return backoffDelayMs(policy, attemptsMade);
          },
        },
      },
    );
    this.#workers.push(worker);
  }

  async close(): Promise<void> {
    const grace = this.opts.closeGraceMs ?? 30_000;
    await Promise.race([
      Promise.all(this.#workers.map((w) => w.close())),
      new Promise((r) => setTimeout(r, grace)),
    ]);
    await Promise.all([...this.#queues.values()].map((q) => q.close()));
  }
}

/**
 * Boot check: BullMQ needs `maxmemory-policy noeviction` (§13.1). Returns the policy found.
 * Some managed Redis offerings disallow CONFIG; then the check returns 'unknown' (⚠️ Verify §13.1).
 */
export async function checkRedisPolicy(redisUrl: string): Promise<string> {
  const { Redis } = await import('ioredis');
  const r = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 2_000 });
  try {
    await r.connect();
    const res = (await r.config('GET', 'maxmemory-policy')) as string[];
    return res[1] ?? 'unknown';
  } catch {
    return 'unknown';
  } finally {
    r.disconnect();
  }
}
