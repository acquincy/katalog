/**
 * Minimal Paystack REST client on undici fetch (KATALOG.md §9.2, §13.1). Only modules/payments may talk to a
 * payment provider (§13.3 rule 3). The secret key is sent only in the Authorization header and is never logged.
 * Tests inject an undici MockAgent as `dispatcher`.
 */
import { fetch, type Dispatcher } from 'undici';
import { ProviderError, type ProviderErrorCode } from '../errors.js';

export const PAYSTACK_BASE_URL = 'https://api.paystack.co';

export interface PaystackEnvelope<T = unknown> {
  status: boolean;
  message: string;
  data?: T;
  meta?: { total?: number; page?: number; pageCount?: number; perPage?: number; next?: string | null } & Record<string, unknown>;
}

export interface PaystackHttpOptions {
  secretKey: string;
  baseUrl?: string;
  dispatcher?: Dispatcher;
  timeoutMs?: number;
}

export interface PaystackResponse<T = unknown> {
  httpStatus: number;
  body: PaystackEnvelope<T>;
  elapsedMs: number;
}

type Query = Record<string, string | number | undefined>;

const DUPLICATE_REF_RE = /duplicate\s+(transaction\s+)?reference/i;

export class PaystackHttp {
  readonly #secretKey: string;
  readonly baseUrl: string;
  readonly #dispatcher: Dispatcher | undefined;
  readonly #timeoutMs: number;

  constructor(opts: PaystackHttpOptions) {
    if (!/^sk_(test|live)_/.test(opts.secretKey)) throw new Error('Paystack secret key must start with sk_test_ or sk_live_');
    this.#secretKey = opts.secretKey;
    this.baseUrl = (opts.baseUrl ?? PAYSTACK_BASE_URL).replace(/\/+$/, '');
    this.#dispatcher = opts.dispatcher;
    this.#timeoutMs = opts.timeoutMs ?? 10_000;
  }

  get isTestKey(): boolean {
    return this.#secretKey.startsWith('sk_test_');
  }

  /**
   * One request. Returns the envelope for 2xx, and for 404 when `allow404` (caller maps to null).
   * Everything else becomes a ProviderError with a code that maps to an action (§13.6 rule 14).
   */
  async request<T = unknown>(
    operation: string,
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    opts: { query?: Query; body?: unknown; allow404?: boolean } = {},
  ): Promise<PaystackResponse<T>> {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(opts.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));
    const started = Date.now();
    let res: Awaited<ReturnType<typeof fetch>>;
    try {
      res = await fetch(url, {
        method,
        headers: {
          authorization: `Bearer ${this.#secretKey}`,
          accept: 'application/json',
          ...(opts.body !== undefined ? { 'content-type': 'application/json' } : {}),
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: AbortSignal.timeout(this.#timeoutMs),
        ...(this.#dispatcher ? { dispatcher: this.#dispatcher } : {}),
      });
    } catch (err) {
      throw new ProviderError('paystack', operation, 'network', err instanceof Error ? err.message : String(err));
    }
    const elapsedMs = Date.now() - started;
    const text = await res.text();
    let body: PaystackEnvelope<T>;
    try {
      body = JSON.parse(text) as PaystackEnvelope<T>;
    } catch {
      if (res.status >= 500) throw new ProviderError('paystack', operation, 'server', 'non-JSON 5xx response', res.status);
      throw new ProviderError('paystack', operation, 'invalid_response', 'response is not JSON', res.status);
    }
    if (body === null || typeof body !== 'object') {
      throw new ProviderError('paystack', operation, 'invalid_response', 'response is not an object', res.status);
    }
    const message = typeof body.message === 'string' ? body.message : '';
    if (res.status >= 200 && res.status < 300 && body.status === true) return { httpStatus: res.status, body, elapsedMs };
    if (res.status === 404 && opts.allow404) return { httpStatus: res.status, body, elapsedMs };

    let code: ProviderErrorCode;
    if (DUPLICATE_REF_RE.test(message)) code = 'duplicate_reference';
    else if (res.status === 401 || res.status === 403) code = 'unauthorized';
    else if (res.status === 404) code = 'not_found';
    else if (res.status === 429) code = 'rate_limited';
    else if (res.status >= 500) code = 'server';
    else if (res.status >= 200 && res.status < 300) code = 'invalid_response'; // 2xx with status:false
    else code = 'bad_request';
    throw new ProviderError('paystack', operation, code, message.slice(0, 200) || 'request failed', res.status);
  }
}
