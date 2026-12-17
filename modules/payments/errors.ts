/**
 * Payment provider errors (KATALOG.md §9.6, §13.6 rule 14 "errors map to actions").
 * Messages never contain secrets, full account numbers or phones.
 */
import type { ProviderName } from './provider.js';

export type ProviderErrorCode =
  | 'duplicate_reference' // Paystack "Duplicate Transaction Reference" -> fetch the existing account (§9.5)
  | 'not_found'
  | 'bad_request'
  | 'unauthorized' // wrong/revoked key - page ops, never retry blindly
  | 'rate_limited'
  | 'server' // provider 5xx
  | 'network' // timeout / connection reset
  | 'invalid_response'; // 2xx but the body is not what the adapter expects

const RETRYABLE: ReadonlySet<ProviderErrorCode> = new Set(['rate_limited', 'server', 'network']);

export class ProviderError extends Error {
  readonly retryable: boolean;
  constructor(
    readonly provider: ProviderName,
    readonly operation: string,
    readonly code: ProviderErrorCode,
    message: string,
    readonly httpStatus?: number,
  ) {
    super(`${provider}.${operation}: ${code}${httpStatus ? ` (HTTP ${httpStatus})` : ''} - ${message}`);
    this.name = 'ProviderError';
    this.retryable = RETRYABLE.has(code);
  }
}

/**
 * The provider answered, but the answer fails a §9.6 gate-3 check (currency not NGN, reference mismatch,
 * amount differs from the webhook claim, reference not issued by us). The payment stays `pending` and the
 * case goes to ops; no customer or seller message.
 */
export class PaymentMismatchError extends Error {
  constructor(
    readonly reason: string,
    readonly details: Record<string, unknown> = {},
  ) {
    super(`payment verification mismatch: ${reason}`);
    this.name = 'PaymentMismatchError';
  }
}

/** The provider still reports the transaction as in flight; the payments job retries with backoff (§6.9). */
export class PaymentStillPendingError extends Error {
  constructor(readonly reference: string) {
    super(`payment ${reference} is still pending at the provider`);
    this.name = 'PaymentStillPendingError';
  }
}
