/**
 * SimTransport - KATALOG.md §13.7.3: `notify.send()` delivers to the local simulator instead of
 * graph.facebook.com. `APP_ENV=prod` refuses to boot with it (config.ts, and this constructor).
 *
 * v0 (WP-03): outbound messages are appended to a SimStore. The CLI simulator (`pnpm sim`) reads the same
 * store to print the bot's replies. Two stores:
 *  - MemorySimStore - tests and single-process use;
 *  - FileSimStore   - JSON lines in `.data/sim/outbound.jsonl`, shared between the worker process (writer)
 *                     and the CLI (reader) with no extra endpoint.
 * The spec's web UI on :3100 with a WebSocket push is a later simulator version (GATE: IDEA-WP-03-7).
 *
 * Fault injection (§13.7.3 "make the Graph API return 131047 / 130429 / 500"): `failNext(...)`.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { newId } from '@katalog/platform';
import { TransportError, type Transport, type TransportMessage } from '../contract.js';

export interface SimRecord {
  /** 1-based position in the store. */
  seq: number;
  at: string; // ISO time the transport accepted it
  phoneNumberId: string;
  to: { waId: string | null; bsuid: string | null };
  waMessageId: string;
  idempotencyKey: string;
  /** The Graph message body (type + type object), exactly what CloudApiTransport would POST. */
  body: Record<string, unknown>;
}

export interface SimStore {
  append(rec: Omit<SimRecord, 'seq'>): SimRecord;
  /** Records with seq > `afterSeq` (default: all). */
  list(afterSeq?: number): SimRecord[];
}

export class MemorySimStore implements SimStore {
  readonly #records: SimRecord[] = [];
  append(rec: Omit<SimRecord, 'seq'>): SimRecord {
    const r = { ...structuredClone(rec), seq: this.#records.length + 1 };
    this.#records.push(r);
    return r;
  }
  list(afterSeq = 0): SimRecord[] {
    return this.#records.filter((r) => r.seq > afterSeq).map((r) => structuredClone(r));
  }
}

/** Default location shared by the worker (writer) and `pnpm sim` (reader). Under the git-ignored `.data/`. */
export const DEFAULT_SIM_STORE_PATH = '.data/sim/outbound.jsonl';

/** Append-only JSON lines. One small appendFileSync per message (atomic enough for a dev tool). */
export class FileSimStore implements SimStore {
  readonly path: string;
  constructor(path: string = DEFAULT_SIM_STORE_PATH) {
    this.path = resolve(path);
  }
  #readAll(): SimRecord[] {
    if (!existsSync(this.path)) return [];
    return readFileSync(this.path, 'utf8')
      .split('\n')
      .filter((l) => l.trim())
      .map((l, i) => ({ ...(JSON.parse(l) as Omit<SimRecord, 'seq'>), seq: i + 1 }));
  }
  append(rec: Omit<SimRecord, 'seq'>): SimRecord {
    mkdirSync(dirname(this.path), { recursive: true });
    const seq = this.#readAll().length + 1;
    appendFileSync(this.path, `${JSON.stringify(rec)}\n`, 'utf8');
    return { ...rec, seq };
  }
  list(afterSeq = 0): SimRecord[] {
    return this.#readAll().filter((r) => r.seq > afterSeq);
  }
}

export interface SimFault {
  metaCode: number | null;
  httpStatus: number | null;
  message?: string;
}

export interface SimTransportOptions {
  appEnv: string;
  store?: SimStore;
  now?: () => Date;
}

export class SimTransport implements Transport {
  readonly name = 'sim' as const;
  readonly store: SimStore;
  readonly #faults: SimFault[] = [];
  readonly #now: () => Date;

  constructor(opts: SimTransportOptions) {
    // §13.7.3: APP_ENV=prod refuses to boot with SimTransport (also enforced by config.ts).
    if (opts.appEnv === 'prod') throw new Error('SimTransport is forbidden when APP_ENV=prod');
    this.store = opts.store ?? new MemorySimStore();
    this.#now = opts.now ?? (() => new Date());
  }

  /** Make the next send(s) fail like the Graph API would (e.g. 131047, 130429, HTTP 500). */
  failNext(fault: SimFault, times = 1): void {
    for (let i = 0; i < times; i++) this.#faults.push(fault);
  }

  async send(msg: TransportMessage): Promise<{ waMessageId: string }> {
    const fault = this.#faults.shift();
    if (fault) throw new TransportError(fault.message ?? `sim fault ${fault.metaCode ?? fault.httpStatus}`, fault.httpStatus, fault.metaCode);
    const waMessageId = `wamid.SIM${newId().replace(/-/g, '')}`;
    this.store.append({
      at: this.#now().toISOString(),
      phoneNumberId: msg.phoneNumberId,
      to: { waId: msg.to.waId ?? null, bsuid: msg.to.bsuid ?? null },
      waMessageId,
      idempotencyKey: msg.idempotencyKey,
      body: structuredClone(msg.body),
    });
    return { waMessageId };
  }

  /** Records addressed to one recipient (tests, CLI). */
  sentTo(waIdOrBsuid: string): SimRecord[] {
    return this.store.list().filter((r) => r.to.waId === waIdOrBsuid || r.to.bsuid === waIdOrBsuid);
  }
}
