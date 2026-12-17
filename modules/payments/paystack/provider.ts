/**
 * PaystackProvider - the §9.14 PaymentProvider adapter for Paystack Pay with Transfer (KATALOG.md §9.1-9.6, §9.9).
 *
 * - issueTransferAccount: POST /charge with `bank_transfer`, amount in kobo, `subaccount` + `transaction_charge`
 *   + `bearer` (the split - §9.2 ⚠️ Verify (3), proven by tools/paystack-spike.ts), expiry clamped to 15 min..8 h,
 *   deterministic reference `KT-4821-1`, metadata {order_code, shop_id, attempt}. A "duplicate reference" answer
 *   means a retried create: the adapter fetches the existing account instead of making a second one (§9.5).
 * - parseWebhook: HMAC-SHA512 over the raw body, legacy + v2 (§9.6). Bodies are never trusted: a payment event
 *   carries only the reference; the payments worker re-verifies via verifyPayment.
 * - verifyPayment: GET /transaction/verify/:reference - the source of truth.
 * All amounts are integer kobo (§13.6 rule 1); a non-integer amount from the provider is an invalid response.
 */
import { createHmac } from 'node:crypto';
import type { Dispatcher } from 'undici';
import { kobo, systemClock, type Clock, type Config, type Kobo, type Logger } from '@katalog/platform';
import {
  WebhookSignatureError,
  type PaymentProvider,
  type ProviderEvent,
  type TransferAccount,
  type TransferAccountRequest,
  type VerifiedPayment,
} from '../provider.js';
import { ProviderError } from '../errors.js';
import { PaystackHttp } from './http.js';
import { parseSigningSecrets, signatureFormat, verifyPaystackWebhook } from './webhook.js';

/** Paystack clamps `account_expires_at` to 15 min..8 h (§9.2); we clamp first so we store what the customer sees. */
export const PWT_MIN_EXPIRY_MS = 15 * 60_000;
export const PWT_MAX_EXPIRY_MS = 8 * 60 * 60_000;
/** §9.9 / D-29: synthetic, non-routable customer email on a domain we control (null MX). PAYSTACK_EMAIL_DOMAIN overrides. */
export const DEFAULT_CUSTOMER_EMAIL_DOMAIN = 'customers.katalog.ng';

export interface PaystackProviderOptions {
  secretKey: string;
  /** keyid -> whsec_ secret for v2 signatures (parseSigningSecrets(PAYSTACK_WEBHOOK_SECRET)). */
  webhookSigningSecrets?: Record<string, string>;
  baseUrl?: string;
  dispatcher?: Dispatcher;
  clock?: Clock;
  logger?: Logger;
  /** §9.6 optional source-IP allowlist. Off by default (proxies/tunnels in dev). */
  enforceIp?: boolean;
  /** ID_HASH_KEY: keys the pseudonymous customer email (D-29). */
  idHashKey: string;
  /** PAYSTACK_EMAIL_DOMAIN (D-29); default customers.katalog.ng. */
  customerEmailDomain?: string;
  timeoutMs?: number;
}

// ---- Paystack response shapes (only the fields we read; everything else is kept in `raw`) ----

interface PaystackChargeData {
  status?: string;
  reference?: string;
  amount?: number;
  account_name?: string;
  account_number?: string;
  bank?: { name?: string; slug?: string; id?: number } | null;
  account_expires_at?: string;
  display_text?: string;
}

export interface PaystackTransaction {
  id?: number;
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  fees?: number | null;
  paid_at?: string | null;
  paidAt?: string | null;
  created_at?: string;
  createdAt?: string;
  channel?: string;
  authorization?: { sender_name?: string | null; sender_bank?: string | null; channel?: string } | null;
  subaccount?: { subaccount_code?: string } | Record<string, unknown> | null;
  split?: Record<string, unknown> | null;
  fees_split?: Record<string, unknown> | null;
  metadata?: unknown;
}

const STATUS_MAP: Record<string, VerifiedPayment['status']> = {
  success: 'successful',
  failed: 'failed',
  reversed: 'reversed',
  // in flight / not yet paid -> keep checking (never "failed" on doubt: money is never silently lost, §9.7)
  abandoned: 'pending',
  ongoing: 'pending',
  pending: 'pending',
  processing: 'pending',
  queued: 'pending',
};

function intKobo(op: string, field: string, v: unknown, { allowNull = false } = {}): Kobo {
  if ((v === null || v === undefined) && allowNull) return kobo(0);
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) {
    throw new ProviderError('paystack', op, 'invalid_response', `${field} is not a non-negative integer kobo amount`);
  }
  return kobo(v);
}

/** Map a Paystack transaction object (verify or list) to the adapter's VerifiedPayment. */
export function toVerifiedPayment(op: string, t: PaystackTransaction, now: Date): VerifiedPayment {
  if (typeof t.reference !== 'string' || !t.reference) {
    throw new ProviderError('paystack', op, 'invalid_response', 'transaction has no reference');
  }
  if (t.currency !== 'NGN') {
    // VerifiedPayment.currency is 'NGN' by contract; anything else is a gate-3 mismatch for the caller (§9.6).
    throw new ProviderError('paystack', op, 'invalid_response', `unexpected currency ${String(t.currency)}`);
  }
  const status = STATUS_MAP[t.status ?? ''] ?? 'pending';
  const paidAtStr = t.paid_at ?? t.paidAt ?? t.created_at ?? t.createdAt;
  const paidAt = paidAtStr ? new Date(paidAtStr) : now;
  return {
    provider: 'paystack',
    providerReference: t.reference,
    // PwT accounts are per transaction: the transaction reference is the account reference (virtual_accounts.provider_ref).
    accountReference: t.reference,
    status,
    amountReceived: intKobo(op, 'amount', t.amount),
    currency: 'NGN',
    providerFee: intKobo(op, 'fees', t.fees, { allowNull: true }),
    payerName: t.authorization?.sender_name ?? undefined,
    payerBank: t.authorization?.sender_bank ?? undefined,
    paidAt: Number.isNaN(paidAt.getTime()) ? now : paidAt,
    raw: t,
  };
}

/**
 * Synthetic customer email for Paystack's required `email` (§9.9, D-29): `c` + the first 20 hex characters of
 * HMAC-SHA256(ID_HASH_KEY, "paystack-email:" + customer_id), at a null-MX domain we control. The same for every
 * customer (phone or BSUID-only): no phone number or BSUID ever reaches Paystack. We never ask anyone for an
 * email (PR-3, D-08). Rotating ID_HASH_KEY changes future addresses only.
 */
export function syntheticCustomerEmail(customerId: string, idHashKey: string, domain = DEFAULT_CUSTOMER_EMAIL_DOMAIN): string {
  if (!customerId) throw new Error('customer id is required for the Paystack email (D-29)');
  if (!idHashKey) throw new Error('ID_HASH_KEY is required for the Paystack email (D-29)');
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(domain)) throw new Error(`invalid email domain: ${domain}`);
  const local = createHmac('sha256', idHashKey).update(`paystack-email:${customerId}`).digest('hex').slice(0, 20);
  return `c${local}@${domain}`;
}

/** What buildChargeBody needs besides the request (D-29). */
export interface ChargeBodyOptions {
  idHashKey: string;
  emailDomain?: string;
}

/** Clamp the requested expiry into Paystack's 15 min..8 h window, relative to now. */
export function clampExpiry(requested: Date, now: Date): Date {
  const delta = requested.getTime() - now.getTime();
  const clamped = Math.min(PWT_MAX_EXPIRY_MS, Math.max(PWT_MIN_EXPIRY_MS, delta));
  return new Date(now.getTime() + clamped);
}

/** The exact /charge body (exported so the spike and the contract tests check the same thing). */
export function buildChargeBody(req: TransferAccountRequest, now: Date, opts: ChargeBodyOptions): Record<string, unknown> {
  if (!Number.isSafeInteger(req.amount) || req.amount <= 0) throw new Error('amount must be a positive integer kobo');
  if (!Number.isSafeInteger(req.katalogFee) || req.katalogFee < 0 || req.katalogFee >= req.amount) {
    throw new Error('katalogFee must be integer kobo, >= 0 and below the amount');
  }
  if (!req.sellerSettlement.subaccountCode) throw new Error('sellerSettlement.subaccountCode is required (Katalog never holds funds, §9.3)');
  return {
    // D-29: pseudonymous; the customer's phone / BSUID / name are not sent in any field.
    email: syntheticCustomerEmail(req.customer.id, opts.idHashKey, opts.emailDomain ?? DEFAULT_CUSTOMER_EMAIL_DOMAIN),
    amount: req.amount,
    currency: 'NGN',
    reference: req.reference,
    bank_transfer: { account_expires_at: clampExpiry(req.expiresAt, now).toISOString() },
    subaccount: req.sellerSettlement.subaccountCode,
    transaction_charge: req.katalogFee,
    // §9.9: seller bears Paystack's fee -> "subaccount"; Katalog bears it -> "account" (main account).
    bearer: req.feeBearer === 'seller' ? 'subaccount' : 'account',
    metadata: {
      order_code: req.metadata.orderCode,
      shop_id: req.metadata.shopId,
      attempt: req.metadata.attempt,
      idempotency_key: req.idempotencyKey,
    },
  };
}

export class PaystackProvider implements PaymentProvider {
  readonly name = 'paystack' as const;
  readonly http: PaystackHttp;
  readonly #clock: Clock;
  readonly #logger: Logger | undefined;
  readonly #secretKey: string;
  readonly #signingSecrets: Record<string, string>;
  readonly #enforceIp: boolean;
  readonly #emailDomain: string;
  readonly #idHashKey: string;

  constructor(opts: PaystackProviderOptions) {
    this.http = new PaystackHttp({ secretKey: opts.secretKey, baseUrl: opts.baseUrl, dispatcher: opts.dispatcher, timeoutMs: opts.timeoutMs });
    this.#secretKey = opts.secretKey;
    this.#signingSecrets = opts.webhookSigningSecrets ?? {};
    this.#clock = opts.clock ?? systemClock;
    this.#logger = opts.logger;
    this.#enforceIp = opts.enforceIp ?? false;
    if (!opts.idHashKey) throw new Error('PaystackProvider needs idHashKey (ID_HASH_KEY) for the customer email (D-29)');
    this.#idHashKey = opts.idHashKey;
    this.#emailDomain = opts.customerEmailDomain ?? DEFAULT_CUSTOMER_EMAIL_DOMAIN;
  }

  async resolveBankAccount(bankCode: string, accountNumber: string): Promise<{ accountName: string }> {
    if (!/^[0-9]{10}$/.test(accountNumber)) throw new Error('account number must be 10 digits (NUBAN)');
    const r = await this.http.request<{ account_name?: string }>('resolveBankAccount', 'GET', '/bank/resolve', {
      query: { account_number: accountNumber, bank_code: bankCode },
    });
    const name = r.body.data?.account_name;
    if (!name) throw new ProviderError('paystack', 'resolveBankAccount', 'invalid_response', 'no account_name');
    return { accountName: name };
  }

  /**
   * POST /subaccount. Paystack has no idempotency key here, so "idempotent on shopId" is the caller's job:
   * check shops.provider_subaccount before calling (§9.4 step 3). shop_id is sent in metadata for support.
   */
  async createSellerSubaccount(input: {
    shopId: string;
    businessName: string;
    bankCode: string;
    accountNumber: string;
    katalogPercent: number;
  }): Promise<{ subaccountCode: string }> {
    const r = await this.http.request<{ subaccount_code?: string }>('createSellerSubaccount', 'POST', '/subaccount', {
      body: {
        business_name: input.businessName,
        settlement_bank: input.bankCode,
        account_number: input.accountNumber,
        percentage_charge: input.katalogPercent,
        metadata: { shop_id: input.shopId },
      },
    });
    const code = r.body.data?.subaccount_code;
    if (!code) throw new ProviderError('paystack', 'createSellerSubaccount', 'invalid_response', 'no subaccount_code');
    return { subaccountCode: code };
  }

  async issueTransferAccount(req: TransferAccountRequest): Promise<TransferAccount> {
    const body = buildChargeBody(req, this.#clock.now(), { idHashKey: this.#idHashKey, emailDomain: this.#emailDomain });
    let data: PaystackChargeData | undefined;
    try {
      const r = await this.http.request<PaystackChargeData>('issueTransferAccount', 'POST', '/charge', { body });
      data = r.body.data;
    } catch (err) {
      if (!(err instanceof ProviderError) || err.code !== 'duplicate_reference') throw err;
      // §9.5: a retried create with the same deterministic reference -> fetch the existing account.
      // GATE: IDEA-WP-05-7 - assumes GET /charge/:reference returns the PwT account details (⚠️ verify in the spike).
      this.#logger?.info({ evt: 'payment.issue.duplicate_reference', reference: req.reference });
      const r = await this.http.request<PaystackChargeData>('issueTransferAccount', 'GET', `/charge/${encodeURIComponent(req.reference)}`);
      data = r.body.data;
    }
    return this.#toTransferAccount(req, data);
  }

  #toTransferAccount(req: TransferAccountRequest, data: PaystackChargeData | undefined): TransferAccount {
    const op = 'issueTransferAccount';
    if (!data) throw new ProviderError('paystack', op, 'invalid_response', 'no data');
    if (typeof data.account_number !== 'string' || !/^[0-9]{10}$/.test(data.account_number)) {
      throw new ProviderError('paystack', op, 'invalid_response', 'account_number is not a 10-digit NUBAN');
    }
    if (data.reference && data.reference !== req.reference) {
      throw new ProviderError('paystack', op, 'invalid_response', 'reference in response differs from the request');
    }
    if (data.amount !== undefined && data.amount !== req.amount) {
      throw new ProviderError('paystack', op, 'invalid_response', 'amount in response differs from the request');
    }
    const expiresAt = data.account_expires_at ? new Date(data.account_expires_at) : clampExpiry(req.expiresAt, this.#clock.now());
    if (Number.isNaN(expiresAt.getTime())) throw new ProviderError('paystack', op, 'invalid_response', 'bad account_expires_at');
    return {
      provider: 'paystack',
      providerRef: req.reference,
      bankName: data.bank?.name ?? 'Paystack',
      accountNumber: data.account_number,
      accountName: data.account_name ?? '',
      amount: req.amount,
      expiresAt,
    };
  }

  /** Paystack has no endpoint to close a PwT account early; it expires on its own (best effort, §9.14). */
  async closeTransferAccount(providerRef: string): Promise<void> {
    this.#logger?.debug({ evt: 'payment.account.close_noop', provider: 'paystack', reference: providerRef });
  }

  parseWebhook(rawBody: Buffer, headers: Record<string, string | undefined>, sourceIp: string): ProviderEvent[] {
    const ok = verifyPaystackWebhook(rawBody, headers, {
      secretKey: this.#secretKey,
      signingSecrets: this.#signingSecrets,
      enforceIp: this.#enforceIp,
      sourceIp,
      nowS: Math.floor(this.#clock.now().getTime() / 1000),
    });
    if (!ok) throw new WebhookSignatureError(`invalid paystack webhook signature (${signatureFormat(headers) ?? 'missing'})`);
    return paystackEventsFromBody(rawBody);
  }

  async verifyPayment(reference: string): Promise<VerifiedPayment | null> {
    const r = await this.http.request<PaystackTransaction>('verifyPayment', 'GET', `/transaction/verify/${encodeURIComponent(reference)}`, {
      allow404: true,
    });
    if (r.httpStatus === 404 || !r.body.data) return null;
    const vp = toVerifiedPayment('verifyPayment', r.body.data, this.#clock.now());
    if (vp.providerReference !== reference) {
      throw new ProviderError('paystack', 'verifyPayment', 'invalid_response', 'verified reference differs from the requested one');
    }
    return vp;
  }

  async *listSuccessfulPayments(from: Date, to: Date): AsyncIterable<VerifiedPayment> {
    for (let page = 1; ; page++) {
      const r = await this.http.request<PaystackTransaction[]>('listSuccessfulPayments', 'GET', '/transaction', {
        query: { status: 'success', from: from.toISOString(), to: to.toISOString(), perPage: 100, page },
      });
      const items = r.body.data ?? [];
      for (const t of items) yield toVerifiedPayment('listSuccessfulPayments', t, this.#clock.now());
      const pageCount = r.body.meta?.pageCount ?? page;
      if (items.length === 0 || page >= pageCount) return;
    }
  }

  /**
   * POST /refund to the ORIGINAL payer (§9.10). Paystack takes no idempotency key on refunds: callers guard with
   * `pay:refund:<payment_id>:<seq>` in their own table before calling (§9.6 line 3195).
   */
  async refund(input: { idempotencyKey: string; providerReference: string; amount?: Kobo; reason: string }): Promise<{
    refundRef: string;
    status: 'pending' | 'processed' | 'failed';
  }> {
    if (input.amount !== undefined && (!Number.isSafeInteger(input.amount) || input.amount <= 0)) {
      throw new Error('refund amount must be a positive integer kobo');
    }
    const r = await this.http.request<{ id?: number | string; status?: string }>('refund', 'POST', '/refund', {
      body: {
        transaction: input.providerReference,
        ...(input.amount !== undefined ? { amount: input.amount } : {}),
        merchant_note: input.reason.slice(0, 200),
      },
    });
    const d = r.body.data;
    if (d?.id === undefined) throw new ProviderError('paystack', 'refund', 'invalid_response', 'no refund id');
    return { refundRef: String(d.id), status: mapRefundStatus(d.status) };
  }

  /**
   * GET /settlement?subaccount= + /settlement/:id/transactions. Field meanings to be confirmed by WP-15
   * reconciliation against a real settlement (§9.8, §9.11 ⚠️ Verify).
   */
  async *listSettlements(
    subaccountCode: string,
    from: Date,
    to: Date,
  ): AsyncIterable<{ settlementRef: string; gross: Kobo; fees: Kobo; net: Kobo; settledAt: Date; references: string[] }> {
    for (let page = 1; ; page++) {
      const r = await this.http.request<Array<Record<string, unknown>>>('listSettlements', 'GET', '/settlement', {
        query: { subaccount: subaccountCode, from: from.toISOString(), to: to.toISOString(), perPage: 100, page },
      });
      const items = r.body.data ?? [];
      for (const s of items) {
        const id = String(s.id);
        const gross = intKobo('listSettlements', 'total_amount', s.total_processed ?? s.total_amount);
        const fees = intKobo('listSettlements', 'total_fees', s.total_fees, { allowNull: true });
        const net = intKobo('listSettlements', 'effective_amount', s.effective_amount ?? gross - fees);
        const tx = await this.http.request<PaystackTransaction[]>('listSettlements', 'GET', `/settlement/${encodeURIComponent(id)}/transactions`, {
          query: { perPage: 100 },
        });
        const references = (tx.body.data ?? []).map((t) => t.reference).filter((x): x is string => typeof x === 'string');
        const settledAt = new Date(String(s.settlement_date ?? s.settled_at ?? s.createdAt ?? ''));
        yield { settlementRef: id, gross, fees, net, settledAt: Number.isNaN(settledAt.getTime()) ? this.#clock.now() : settledAt, references };
      }
      const pageCount = r.body.meta?.pageCount ?? page;
      if (items.length === 0 || page >= pageCount) return;
    }
  }

  /** Cheap authenticated call; > 2 s or 429 = degraded (feeds the §9.13 circuit breaker). */
  async health(): Promise<'up' | 'degraded' | 'down'> {
    try {
      const r = await this.http.request('health', 'GET', '/bank', { query: { country: 'nigeria', perPage: 1 } });
      return r.elapsedMs > 2_000 ? 'degraded' : 'up';
    } catch (err) {
      if (err instanceof ProviderError && err.code === 'rate_limited') return 'degraded';
      return 'down';
    }
  }
}

function mapRefundStatus(s: string | undefined): 'pending' | 'processed' | 'failed' {
  if (s === 'processed') return 'processed';
  if (s === 'failed') return 'failed';
  return 'pending'; // pending, processing, needs-attention
}

/** Normalise a VERIFIED Paystack webhook body into §9.14 ProviderEvents. Never throws. */
export function paystackEventsFromBody(rawBody: Buffer): ProviderEvent[] {
  let body: unknown;
  try {
    body = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return [{ kind: 'ignored', type: 'unparseable' }];
  }
  if (!body || typeof body !== 'object') return [{ kind: 'ignored', type: 'unparseable' }];
  const event = String((body as { event?: unknown }).event ?? '');
  const data = ((body as { data?: unknown }).data ?? {}) as Record<string, unknown>;
  if (event === 'charge.success') {
    const reference = data.reference;
    if (typeof reference === 'string' && reference) return [{ kind: 'payment', reference }];
    return [{ kind: 'ignored', type: 'charge.success:no_reference' }];
  }
  if (event.startsWith('refund.')) {
    const refundRef = data.id ?? data.refund_reference;
    const st = event.slice('refund.'.length);
    if (refundRef !== undefined && refundRef !== null) {
      return [{ kind: 'refund', refundRef: String(refundRef), status: st === 'processed' ? 'processed' : st === 'failed' ? 'failed' : 'pending' }];
    }
  }
  return [{ kind: 'ignored', type: event || 'unknown' }];
}

/** Build the adapter from validated config (§13.5). */
export function createPaystackProvider(
  config: Pick<Config, 'PAYSTACK_SECRET_KEY' | 'PAYSTACK_WEBHOOK_SECRET' | 'ID_HASH_KEY' | 'PAYSTACK_EMAIL_DOMAIN'>,
  extra: Omit<PaystackProviderOptions, 'secretKey' | 'webhookSigningSecrets' | 'idHashKey' | 'customerEmailDomain'> = {},
): PaystackProvider {
  return new PaystackProvider({
    secretKey: config.PAYSTACK_SECRET_KEY,
    webhookSigningSecrets: parseSigningSecrets(config.PAYSTACK_WEBHOOK_SECRET),
    idHashKey: config.ID_HASH_KEY,
    customerEmailDomain: config.PAYSTACK_EMAIL_DOMAIN,
    ...extra,
  });
}
