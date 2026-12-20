/**
 * FakeProvider - an in-memory §9.14 PaymentProvider for tests and the simulator (KATALOG.md §13.7, §12.9).
 *
 * Behaves like Paystack PwT where it matters: deterministic per-reference accounts, idempotent issue (same
 * reference -> same account), signed webhooks (legacy HMAC-SHA512 with the fake's secret), and a verify endpoint
 * that is the source of truth. Test controls: simulateTransfer, setStatus, failNext, overrideVerify.
 */
import { createHash } from 'node:crypto';
import { kobo, systemClock, type Clock, type Kobo } from '@katalog/platform';
import {
  WebhookSignatureError,
  type PaymentProvider,
  type ProviderEvent,
  type ProviderName,
  type TransferAccount,
  type TransferAccountRequest,
  type VerifiedPayment,
} from './provider.js';
import { ProviderError } from './errors.js';
import { clampExpiry, paystackEventsFromBody } from './paystack/provider.js';
import { signPaystackLegacy, verifyPaystackWebhook } from './paystack/webhook.js';

export const FAKE_WEBHOOK_SECRET = 'sk_test_fake_provider_secret';

interface FakeTxn {
  reference: string;
  status: VerifiedPayment['status'];
  amount: Kobo;
  fee: Kobo;
  paidAt: Date;
  payerName?: string;
  payerBank?: string;
}

export interface FakeProviderOptions {
  name?: ProviderName;
  clock?: Clock;
  secret?: string;
}

export class FakeProvider implements PaymentProvider {
  readonly name: ProviderName;
  readonly #clock: Clock;
  readonly secret: string;
  readonly accounts = new Map<string, TransferAccount & { request: TransferAccountRequest }>();
  readonly transactions = new Map<string, FakeTxn>();
  readonly refunds: Array<{ refundRef: string; providerReference: string; amount?: Kobo; reason: string; idempotencyKey: string }> = [];
  readonly calls: string[] = [];
  #failNext: Array<{ op: string; error: Error }> = [];
  #verifyOverride = new Map<string, VerifiedPayment | null>();

  constructor(opts: FakeProviderOptions = {}) {
    this.name = opts.name ?? 'paystack';
    this.#clock = opts.clock ?? systemClock;
    this.secret = opts.secret ?? FAKE_WEBHOOK_SECRET;
  }

  /** Make the next call to `op` throw (e.g. a retryable ProviderError 'server'). */
  failNext(op: string, error: Error = new ProviderError(this.name, op, 'server', 'fake outage', 503)): void {
    this.#failNext.push({ op, error });
  }

  /** Force what verifyPayment returns for a reference (null = "not found at provider"). */
  overrideVerify(reference: string, value: VerifiedPayment | null): void {
    this.#verifyOverride.set(reference, value);
  }

  #maybeFail(op: string): void {
    this.calls.push(op);
    const i = this.#failNext.findIndex((f) => f.op === op);
    if (i >= 0) throw this.#failNext.splice(i, 1)[0]!.error;
  }

  async resolveBankAccount(bankCode: string, accountNumber: string): Promise<{ accountName: string }> {
    this.#maybeFail('resolveBankAccount');
    return { accountName: `TEST ACCOUNT ${bankCode}-${accountNumber.slice(-4)}` };
  }

  async createSellerSubaccount(input: { shopId: string }): Promise<{ subaccountCode: string }> {
    this.#maybeFail('createSellerSubaccount');
    return { subaccountCode: `ACCT_fake${createHash('sha256').update(input.shopId).digest('hex').slice(0, 10)}` };
  }

  async issueTransferAccount(req: TransferAccountRequest): Promise<TransferAccount> {
    this.#maybeFail('issueTransferAccount');
    const existing = this.accounts.get(req.reference);
    if (existing) {
      const { request: _r, ...account } = existing;
      return account; // idempotent on reference, like Paystack's duplicate-reference path
    }
    const digits = BigInt('0x' + createHash('sha256').update(req.reference).digest('hex').slice(0, 12)).toString().padStart(10, '0');
    const account: TransferAccount = {
      provider: this.name,
      providerRef: req.reference,
      bankName: 'Wema Bank',
      accountNumber: `99${digits.slice(-8)}`,
      accountName: 'KATALOG/TEST SHOP',
      amount: req.amount,
      expiresAt: clampExpiry(req.expiresAt, this.#clock.now()),
    };
    this.accounts.set(req.reference, { ...account, request: structuredClone(req) });
    return account;
  }

  async closeTransferAccount(providerRef: string): Promise<void> {
    this.calls.push('closeTransferAccount');
    void providerRef;
  }

  /** The customer transfers `amount` to the account for `reference`. Returns a signed charge.success webhook. */
  simulateTransfer(
    reference: string,
    amount: number,
    opts: { payerName?: string; payerBank?: string; fee?: number; webhookAmount?: number } = {},
  ): { rawBody: Buffer; headers: Record<string, string> } {
    const t: FakeTxn = {
      reference,
      status: 'successful',
      amount: kobo(amount),
      fee: kobo(opts.fee ?? Math.min(200_000, Math.floor((amount * 150 + 5_000) / 10_000) + (amount >= 250_000 ? 10_000 : 0))),
      paidAt: this.#clock.now(),
      payerName: opts.payerName ?? 'TUNDE BAKARE',
      payerBank: opts.payerBank ?? 'OPay',
    };
    this.transactions.set(reference, t);
    return this.webhook('charge.success', { reference, amount: opts.webhookAmount ?? amount, currency: 'NGN', status: 'success', channel: 'bank_transfer' });
  }

  setStatus(reference: string, status: VerifiedPayment['status']): void {
    const t = this.transactions.get(reference);
    if (!t) throw new Error(`no fake transaction ${reference}`);
    t.status = status;
  }

  /** A signed webhook with an arbitrary event body (legacy signature, as Paystack sends by default). */
  webhook(event: string, data: Record<string, unknown>): { rawBody: Buffer; headers: Record<string, string> } {
    const rawBody = Buffer.from(JSON.stringify({ event, data }));
    return { rawBody, headers: { 'content-type': 'application/json', 'x-paystack-signature': signPaystackLegacy(rawBody, this.secret) } };
  }

  parseWebhook(rawBody: Buffer, headers: Record<string, string | undefined>, sourceIp: string): ProviderEvent[] {
    this.calls.push('parseWebhook');
    const ok = verifyPaystackWebhook(rawBody, headers, { secretKey: this.secret, signingSecrets: {}, enforceIp: false, sourceIp });
    if (!ok) throw new WebhookSignatureError();
    return paystackEventsFromBody(rawBody);
  }

  async verifyPayment(reference: string): Promise<VerifiedPayment | null> {
    this.#maybeFail('verifyPayment');
    if (this.#verifyOverride.has(reference)) return this.#verifyOverride.get(reference) ?? null;
    const t = this.transactions.get(reference);
    if (!t) return null;
    return this.#toVerified(t);
  }

  #toVerified(t: FakeTxn): VerifiedPayment {
    return {
      provider: this.name,
      providerReference: t.reference,
      accountReference: t.reference,
      status: t.status,
      amountReceived: t.amount,
      currency: 'NGN',
      providerFee: t.fee,
      payerName: t.payerName,
      payerBank: t.payerBank,
      paidAt: t.paidAt,
      raw: { fake: true, reference: t.reference, status: t.status, amount: t.amount, currency: 'NGN', fees: t.fee },
    };
  }

  async *listSuccessfulPayments(from: Date, to: Date): AsyncIterable<VerifiedPayment> {
    for (const t of this.transactions.values()) {
      if (t.status === 'successful' && t.paidAt >= from && t.paidAt <= to) yield this.#toVerified(t);
    }
  }

  async refund(input: { idempotencyKey: string; providerReference: string; amount?: Kobo; reason: string }): Promise<{
    refundRef: string;
    status: 'pending' | 'processed' | 'failed';
  }> {
    this.#maybeFail('refund');
    const prior = this.refunds.find((r) => r.idempotencyKey === input.idempotencyKey);
    if (prior) return { refundRef: prior.refundRef, status: 'pending' };
    const refundRef = `RF-${this.refunds.length + 1}`;
    this.refunds.push({ refundRef, ...input });
    return { refundRef, status: 'pending' };
  }

  // eslint-disable-next-line require-yield
  async *listSettlements(): AsyncIterable<{ settlementRef: string; gross: Kobo; fees: Kobo; net: Kobo; settledAt: Date; references: string[] }> {
    return;
  }

  async health(): Promise<'up' | 'degraded' | 'down'> {
    return 'up';
  }
}
