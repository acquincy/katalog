/**
 * Order codes - KATALOG.md §7.7 (lines 2482-2503), naming contract §0.9 (`KT-4821`), §7.2
 * `orders.code text NOT NULL UNIQUE CHECK (code ~ '^KT-[0-9]{4,9}$')`, §11 `order_code_index`.
 *
 * `KT-` + digits, random (leaks no order volume, cannot be enumerated), no leading zero, globally unique.
 * The caller supplies `insert(code)`: `INSERT ... ON CONFLICT (code) DO NOTHING RETURNING id` -> true if it
 * took the code. Up to 6 attempts; from the 3rd failed attempt the width grows by one digit (max 9) because the
 * space is crowded. The collision rate is exposed for the "> 1% alerts" metric.
 *
 * Built by WP-04 for the order-code part of §7.7; the orders module (WP-10) calls it when creating a draft order.
 * Deviation from the §7.7 sketch: the width is generator state with an injected start value instead of a
 * module-level `process.env.ORDER_CODE_DIGITS` read (config goes through the zod config, §13.5).
 * GATE: IDEA-WP-04-6
 */
import { randomInt } from 'node:crypto';

export const ORDER_CODE_PREFIX = 'KT-';
export const ORDER_CODE_MIN_DIGITS = 4;
export const ORDER_CODE_MAX_DIGITS = 9;
export const ORDER_CODE_ATTEMPTS = 6;
/** Matches what we issue (no leading zero). The DB CHECK (`^KT-[0-9]{4,9}$`) is the looser outer fence. */
export const ORDER_CODE_RE = /^KT-[1-9][0-9]{3,8}$/;

export function isOrderCode(s: unknown): s is string {
  return typeof s === 'string' && ORDER_CODE_RE.test(s);
}

/**
 * Accept the ways a person may say or type a code ("kt 4821", "KT4821", "#KT-4821") and return the canonical
 * form, or null. For free text such as "problem KT-4821" (§8.6) - button ids carry the canonical form already.
 */
export function parseOrderCode(text: string): string | null {
  const m = /\bKT\s*-?\s*([1-9][0-9]{3,8})\b/i.exec(text.normalize('NFKC'));
  return m ? `${ORDER_CODE_PREFIX}${m[1]}` : null;
}

export class OrderCodeSpaceExhaustedError extends Error {
  constructor(attempts: number, width: number) {
    super(`order code space exhausted after ${attempts} attempts (width ${width})`);
    this.name = 'OrderCodeSpaceExhaustedError';
  }
}

export interface OrderCodeGeneratorOptions {
  /** Starting width (default 4 -> KT-4821; ops raises it as volume grows, §7.7). */
  digits?: number;
  /** Random integer in [min, max). Default node:crypto randomInt (CSPRNG). */
  randomInt?: (min: number, max: number) => number;
}

export interface OrderCodeStats {
  issued: number;
  collisions: number;
  /** collisions / attempts - alert above 0.01 (§7.7). */
  collisionRate: number;
}

export class OrderCodeGenerator {
  #width: number;
  #issued = 0;
  #collisions = 0;
  readonly #rand: (min: number, max: number) => number;

  constructor(opts: OrderCodeGeneratorOptions = {}) {
    const d = opts.digits ?? ORDER_CODE_MIN_DIGITS;
    if (!Number.isInteger(d) || d < ORDER_CODE_MIN_DIGITS || d > ORDER_CODE_MAX_DIGITS) {
      throw new Error(`order code digits must be an integer ${ORDER_CODE_MIN_DIGITS}-${ORDER_CODE_MAX_DIGITS}, got ${d}`);
    }
    this.#width = d;
    this.#rand = opts.randomInt ?? randomInt;
  }

  /** Current width in digits. */
  get width(): number {
    return this.#width;
  }

  /** A candidate of the current width (no leading zero). Pure apart from randomness. */
  candidate(): string {
    const n = this.#rand(10 ** (this.#width - 1), 10 ** this.#width);
    return `${ORDER_CODE_PREFIX}${n}`;
  }

  /** Try codes until `insert` accepts one. Throws OrderCodeSpaceExhaustedError after 6 attempts. */
  async next(insert: (code: string) => Promise<boolean>): Promise<string> {
    for (let attempt = 0; attempt < ORDER_CODE_ATTEMPTS; attempt++) {
      const code = this.candidate();
      if (await insert(code)) {
        this.#issued++;
        return code;
      }
      this.#collisions++;
      if (attempt >= 2) this.#width = Math.min(this.#width + 1, ORDER_CODE_MAX_DIGITS); // crowded space: widen
    }
    throw new OrderCodeSpaceExhaustedError(ORDER_CODE_ATTEMPTS, this.#width);
  }

  stats(): OrderCodeStats {
    const attempts = this.#issued + this.#collisions;
    return { issued: this.#issued, collisions: this.#collisions, collisionRate: attempts === 0 ? 0 : this.#collisions / attempts };
  }
}

/** Process-wide default generator (width persists across calls, as in the §7.7 sketch). */
let defaultGenerator = new OrderCodeGenerator();

/** §7.7 `newOrderCode(insert)`. */
export function newOrderCode(insert: (code: string) => Promise<boolean>): Promise<string> {
  return defaultGenerator.next(insert);
}

/** Set the starting width at process start (from config) or in tests. */
export function configureOrderCodes(opts: OrderCodeGeneratorOptions): OrderCodeGenerator {
  defaultGenerator = new OrderCodeGenerator(opts);
  return defaultGenerator;
}
