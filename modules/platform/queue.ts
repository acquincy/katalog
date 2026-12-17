/**
 * Queue interface - KATALOG.md §13.1 (BullMQ at Stages 0-2), §13.2 (queues), §6.9 (retries/dead letters),
 * §13.8 (job payloads versioned `v: 1`).
 *
 * Business code never publishes to a queue directly (§13.6 rule 9 - it writes outbox `events` rows);
 * queues are used by ingress (apps/web), the outbox relay and the worker handlers.
 *
 * Implementations:
 *  - InMemoryQueueSystem (this file) - deterministic, clock-driven, for tests and the simulator.
 *  - BullMqQueueSystem (queue-bullmq.ts) - Redis-backed, for dev with docker-compose, staging, prod.
 */
import type { Clock } from './clock.js';
import { systemClock } from './clock.js';

/** Logical queue names (§13.2, §6.9). Outbound is one queue per sending phone number (§6.6). */
export const QUEUES = {
  inbound: 'inbound',
  waStatus: 'wa-status',
  outbound: 'outbound',
  media: 'media',
  render: 'render',
  nlu: 'nlu',
  payments: 'payments',
  outboxRelay: 'outbox-relay',
  sweepers: 'sweepers',
} as const;
export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

/**
 * §6.6: "One BullMQ queue per phone_number_id" (`outbound:*` in §6.9). BullMQ forbids ':' in queue
 * names, so the physical name uses '-'. GATE: IDEA-WP-01-4
 */
export const outboundQueueName = (phoneNumberId: string): string => `${QUEUES.outbound}-${phoneNumberId}`;

export interface BackoffPolicy {
  type: 'exponential' | 'fixed';
  /** First retry delay. */
  delayMs: number;
  /** Cap for exponential growth. */
  maxDelayMs?: number;
  /** Add up to ±20% random jitter (outbound, §6.6). */
  jitter?: boolean;
}

export interface RetryPolicy {
  attempts: number; // total attempts including the first; Infinity allowed for outbox
  backoff: BackoffPolicy;
}

/** §6.9 "Retries and dead letters" table. */
export const RETRY_POLICIES: Record<string, RetryPolicy> = {
  [QUEUES.inbound]: { attempts: 5, backoff: { type: 'exponential', delayMs: 1_000, maxDelayMs: 60_000 } },
  [QUEUES.waStatus]: { attempts: 6, backoff: { type: 'exponential', delayMs: 2_000, maxDelayMs: 60_000 } },
  [QUEUES.outbound]: { attempts: 8, backoff: { type: 'exponential', delayMs: 2_000, maxDelayMs: 300_000, jitter: true } },
  [QUEUES.media]: { attempts: 4, backoff: { type: 'exponential', delayMs: 5_000, maxDelayMs: 120_000 } },
  [QUEUES.nlu]: { attempts: 2, backoff: { type: 'fixed', delayMs: 1_000 } },
  [QUEUES.payments]: { attempts: 10, backoff: { type: 'exponential', delayMs: 5_000, maxDelayMs: 1_800_000 } },
  [QUEUES.outboxRelay]: { attempts: Number.POSITIVE_INFINITY, backoff: { type: 'exponential', delayMs: 1_000, maxDelayMs: 300_000 } },
};
const DEFAULT_RETRY: RetryPolicy = { attempts: 3, backoff: { type: 'exponential', delayMs: 1_000, maxDelayMs: 60_000 } };

export function retryPolicyFor(queue: string): RetryPolicy {
  if (queue.startsWith(`${QUEUES.outbound}-`)) return RETRY_POLICIES[QUEUES.outbound]!;
  return RETRY_POLICIES[queue] ?? DEFAULT_RETRY;
}

/** Delay before the next attempt, given how many attempts have already been made (>= 1). */
export function backoffDelayMs(b: BackoffPolicy, attemptsMade: number, random: () => number = Math.random): number {
  const base = b.type === 'fixed' ? b.delayMs : b.delayMs * 2 ** Math.max(0, attemptsMade - 1);
  const capped = Math.min(base, b.maxDelayMs ?? Number.POSITIVE_INFINITY);
  if (!b.jitter) return capped;
  return Math.max(0, Math.round(capped * (0.8 + 0.4 * random())));
}

export interface JobOptions {
  /** Idempotency: a second add with the same id while the job is known is dropped (§6.9). */
  jobId?: string;
  delayMs?: number;
  /** Overrides the queue's RetryPolicy. */
  retry?: RetryPolicy;
}

export interface Job<T = unknown> {
  id: string;
  queue: string;
  name: string;
  data: T;
  /** Attempts already made before this one (0 on first run). */
  attemptsMade: number;
}

export type JobHandler<T = unknown> = (job: Job<T>) => Promise<void>;

export interface AddResult {
  id: string;
}

export interface ProcessOptions {
  concurrency?: number;
}

/** The contract every queue backend implements. */
export interface QueueSystem {
  add<T>(queue: string, name: string, data: T, opts?: JobOptions): Promise<AddResult>;
  /** Register the single handler for a queue (one handler per queue per process). */
  process<T>(queue: string, handler: JobHandler<T>, opts?: ProcessOptions): void;
  /** Stop taking new jobs, finish current ones (§13.8: 30 s grace on SIGTERM), release connections. */
  close(): Promise<void>;
}

/** Versioned envelope stored by persistent backends (§13.8 "Job payloads are versioned (v: 1)"). */
export interface JobEnvelope<T = unknown> {
  v: 1;
  data: T;
}

// ---------------------------------------------------------------------------------------------
// In-memory implementation
// ---------------------------------------------------------------------------------------------

type JobState = 'waiting' | 'completed' | 'failed';
interface MemJob {
  id: string;
  seq: number;
  queue: string;
  name: string;
  data: unknown;
  runAt: number;
  attemptsMade: number;
  retry: RetryPolicy;
  state: JobState;
  lastError?: string;
}

export interface DeadLetter {
  id: string;
  queue: string;
  name: string;
  data: unknown;
  attemptsMade: number;
  error: string;
}

/**
 * Deterministic queue for tests. Nothing runs by itself: call `runDue()` (or `drain()`) to process
 * every job whose run time has come, according to the injected clock. With a FakeClock, delayed jobs
 * and retries run after `clock.advance(...)` + `runDue()`.
 */
export class InMemoryQueueSystem implements QueueSystem {
  readonly #jobs = new Map<string, MemJob>();
  readonly #handlers = new Map<string, JobHandler<unknown>>();
  readonly deadLetters: DeadLetter[] = [];
  #seq = 0;
  #closed = false;

  constructor(
    private readonly clock: Clock = systemClock,
    private readonly random: () => number = () => 0.5,
  ) {}

  async add<T>(queue: string, name: string, data: T, opts: JobOptions = {}): Promise<AddResult> {
    if (this.#closed) throw new Error('queue system is closed');
    const id = opts.jobId ?? `${queue}#${++this.#seq}`;
    if (this.#jobs.has(id)) return { id }; // idempotent: duplicate jobId dropped
    this.#jobs.set(id, {
      id,
      seq: ++this.#seq,
      queue,
      name,
      data: structuredClone(data),
      runAt: this.clock.now().getTime() + (opts.delayMs ?? 0),
      attemptsMade: 0,
      retry: opts.retry ?? retryPolicyFor(queue),
      state: 'waiting',
    });
    return { id };
  }

  process<T>(queue: string, handler: JobHandler<T>): void {
    if (this.#handlers.has(queue)) throw new Error(`queue "${queue}" already has a handler`);
    this.#handlers.set(queue, handler as JobHandler<unknown>);
  }

  /** Jobs that are waiting and due now, in run-time then insertion order. */
  #due(): MemJob[] {
    const now = this.clock.now().getTime();
    return [...this.#jobs.values()]
      .filter((j) => j.state === 'waiting' && j.runAt <= now && this.#handlers.has(j.queue))
      .sort((a, b) => a.runAt - b.runAt || a.seq - b.seq);
  }

  /**
   * Process due jobs until none are due (jobs enqueued by handlers run in the same call if due).
   * Returns the number of handler invocations. `maxRuns` guards against accidental infinite loops.
   */
  async runDue(maxRuns = 10_000): Promise<number> {
    let runs = 0;
    for (;;) {
      const next = this.#due()[0];
      if (!next) return runs;
      if (++runs > maxRuns) throw new Error(`InMemoryQueueSystem.runDue exceeded ${maxRuns} runs`);
      const handler = this.#handlers.get(next.queue)!;
      try {
        await handler({ id: next.id, queue: next.queue, name: next.name, data: structuredClone(next.data), attemptsMade: next.attemptsMade });
        next.attemptsMade++;
        next.state = 'completed';
      } catch (err) {
        next.attemptsMade++;
        next.lastError = err instanceof Error ? err.message : String(err);
        if (next.attemptsMade >= next.retry.attempts) {
          next.state = 'failed';
          this.deadLetters.push({ id: next.id, queue: next.queue, name: next.name, data: next.data, attemptsMade: next.attemptsMade, error: next.lastError });
        } else {
          next.runAt = this.clock.now().getTime() + backoffDelayMs(next.retry.backoff, next.attemptsMade, this.random);
        }
      }
    }
  }

  /** Alias of runDue - reads better in tests. */
  drain(): Promise<number> {
    return this.runDue();
  }

  /** Inspect jobs (tests). */
  jobs(queue?: string): ReadonlyArray<Readonly<Omit<MemJob, 'seq'>>> {
    return [...this.#jobs.values()].filter((j) => !queue || j.queue === queue).sort((a, b) => a.seq - b.seq);
  }

  waiting(queue?: string): number {
    return this.jobs(queue).filter((j) => j.state === 'waiting').length;
  }

  async close(): Promise<void> {
    this.#closed = true;
  }
}
