/**
 * Deterministic references and idempotency keys for money writes (KATALOG.md §9.5, §9.6, §7.6).
 *
 * - Provider reference (sent to Paystack as `reference`, stored as virtual_accounts.provider_ref):
 *   `<order code>-<attempt>` = `KT-4821-1`, `KT-4821-2` for a top-up / new account (§9.5 line 3099).
 *   Deterministic, so a retried create gets Paystack's "duplicate reference" error instead of a second account.
 * - Idempotency key of the issue operation: `pay:issue:<order_id>:<attempt>` (§9.6 line 3195).
 *
 * GATE: IDEA-WP-05-3 - §7.6 line 2476 names the VA key `va:<order_id>:<attempt>` "sent to the provider as its
 * reference", which disagrees with §9.5/§9.6 (money section owns this, §0.6). We follow §9.
 */
const ORDER_CODE_RE = /^KT-[0-9]{4,9}$/;
const REFERENCE_RE = /^(KT-[0-9]{4,9})-([1-9][0-9]{0,2})$/;

export function transferReference(orderCode: string, attempt: number): string {
  if (!ORDER_CODE_RE.test(orderCode)) throw new Error(`invalid order code "${orderCode}" (expected KT-4821, §7.7)`);
  if (!Number.isSafeInteger(attempt) || attempt < 1 || attempt > 999) throw new Error(`invalid attempt ${attempt}`);
  return `${orderCode}-${attempt}`;
}

/** `KT-4821-2` -> { orderCode: 'KT-4821', attempt: 2 }; null for anything else (e.g. a reference we never issued). */
export function parseTransferReference(reference: string): { orderCode: string; attempt: number } | null {
  const m = REFERENCE_RE.exec(reference);
  return m ? { orderCode: m[1]!, attempt: Number(m[2]) } : null;
}

export const issueIdempotencyKey = (orderId: string, attempt: number): string => `pay:issue:${orderId}:${attempt}`;
export const refundIdempotencyKey = (paymentId: string, seq: number): string => `pay:refund:${paymentId}:${seq}`;
export const manualPaidIdempotencyKey = (orderId: string): string => `pay:manual:${orderId}`;

/** Queue job id for verifying one provider reference (dedupes webhook retries in the queue, §6.9). */
export const verifyJobId = (provider: string, reference: string): string => `verify-${provider}-${reference}`;
