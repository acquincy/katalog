// modules/payments/provider.ts
/**
 * Provider adapter interface - copied from KATALOG.md §9.14 (lines 3362-3443).
 *
 * Only modules/payments talks to a payment provider (§6.5, §13.3 rule 3). Amounts are integer kobo.
 *
 * ONE deliberate difference from the §9.14 listing (GATE: IDEA-WP-01-5):
 *  - §9.14 declares its own `Kobo` (brand "kobo") and a `kobo(naira)` helper that converts naira->kobo.
 *    §13.6 rule 1 (modules/platform/money.ts) declares `Kobo` (brand 'Kobo') and `kobo(n)` that brands an
 *    integer kobo value. Two incompatible brands and two `kobo()` functions with different meanings
 *    would cause unit bugs at module boundaries (₦ vs kobo, x100). We use the platform `Kobo` type and
 *    the platform `naira()` for naira->kobo; no second `kobo()` is exported here.
 */
import type { Kobo } from '@katalog/platform';

export type { Kobo };
export type ProviderName = 'paystack' | 'monnify' | 'flutterwave' | 'manual';

export interface TransferAccountRequest {
  idempotencyKey: string; // pay:issue:<order_id>:<attempt>
  reference: string; // KT-4821-1
  amount: Kobo; // what the account must receive (order total or top-up remainder)
  expiresAt: Date; // clamped by adapter to provider limits (Paystack 15 min..8 h)
  sellerSettlement: { subaccountCode: string };
  katalogFee: Kobo; // flat split to Katalog's main account
  feeBearer: 'seller' | 'katalog'; // "customer pays" is done by grossing up `amount` upstream
  /** `id` = customers.id; the Paystack adapter derives its pseudonymous email from it (D-29). */
  customer: { id: string; waId?: string; bsuid?: string; displayName: string };
  metadata: { orderCode: string; shopId: string; attempt: number };
}

export interface TransferAccount {
  provider: ProviderName;
  providerRef: string;
  bankName: string;
  accountNumber: string; // 10-digit NUBAN
  accountName: string;
  amount: Kobo;
  expiresAt: Date;
}

export interface VerifiedPayment {
  provider: ProviderName;
  providerReference: string; // unique per credit; used for the payments dedupe index
  accountReference: string; // ties back to virtual_accounts.provider_ref
  status: 'successful' | 'failed' | 'reversed' | 'pending';
  amountReceived: Kobo;
  currency: 'NGN';
  providerFee: Kobo;
  payerName?: string;
  payerBank?: string;
  paidAt: Date;
  raw: unknown; // verified payload, stored in payments.raw
}

export type ProviderEvent =
  | { kind: 'payment'; reference: string } // always re-verify; never trust the body
  | { kind: 'refund'; refundRef: string; status: 'pending' | 'processed' | 'failed' }
  | { kind: 'settlement'; settlementRef: string }
  | { kind: 'ignored'; type: string };

export interface PaymentProvider {
  readonly name: ProviderName;

  /** Resolve a bank account to its registered name (seller onboarding). */
  resolveBankAccount(bankCode: string, accountNumber: string): Promise<{ accountName: string }>;
  /** Create the seller's settlement target. Idempotent on shopId. */
  createSellerSubaccount(input: {
    shopId: string;
    businessName: string;
    bankCode: string;
    accountNumber: string;
    katalogPercent: number;
  }): Promise<{ subaccountCode: string }>;

  /** Issue a per-order temporary account. MUST be idempotent on idempotencyKey/reference. */
  issueTransferAccount(req: TransferAccountRequest): Promise<TransferAccount>;
  /** Close or expire early if the provider supports it (order cancelled). Best effort. */
  closeTransferAccount(providerRef: string): Promise<void>;

  /** Throws WebhookSignatureError on a bad signature. Returns normalised events. */
  parseWebhook(rawBody: Buffer, headers: Record<string, string | undefined>, sourceIp: string): ProviderEvent[];
  /** Source of truth. Called after every webhook and by reconciliation. */
  verifyPayment(reference: string): Promise<VerifiedPayment | null>;
  listSuccessfulPayments(from: Date, to: Date): AsyncIterable<VerifiedPayment>;

  refund(input: {
    idempotencyKey: string;
    providerReference: string;
    amount?: Kobo;
    reason: string;
  }): Promise<{ refundRef: string; status: 'pending' | 'processed' | 'failed' }>;
  listSettlements(
    subaccountCode: string,
    from: Date,
    to: Date,
  ): AsyncIterable<{
    settlementRef: string;
    gross: Kobo;
    fees: Kobo;
    net: Kobo;
    settledAt: Date;
    references: string[];
  }>;

  health(): Promise<'up' | 'degraded' | 'down'>;
}

/** Thrown by parseWebhook on a bad or missing signature (§9.6). */
export class WebhookSignatureError extends Error {
  constructor(message = 'invalid webhook signature') {
    super(message);
    this.name = 'WebhookSignatureError';
  }
}
