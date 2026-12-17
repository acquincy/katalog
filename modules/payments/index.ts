/**
 * modules/payments - public API (§6.5: provider interface + adapters, matching, payouts).
 * Only this module talks to a payment provider (§13.3 rule 3). Import only from here.
 * Owner: WP-05 (adapter + Paystack spike + webhook/verify path), WP-14 (live path), WP-15 (reconciliation).
 */
import { NotImplementedError, type Clock, type Config, type Logger } from '@katalog/platform';
import type { PaymentProvider, ProviderName } from './provider.js';
import { createPaystackProvider } from './paystack/provider.js';

export * from './provider.js';
export * from './errors.js';
export * from './references.js';
export * from './fees.js';
export * from './matching.js';
export * from './orders-port.js';
export { saveVirtualAccount, sumSuccessfulKobo, recordOpsReview, type OpsReason } from './store.js';
export { ingestProviderWebhook, enqueueVerify, flattenHeaders, type IngestDeps, type IngestResult, type PaymentVerifyJob } from './ingest.js';
export { verifyAndApplyPayment, OrderChangedConcurrentlyError, type VerifyDeps, type VerifyOutcome } from './verify.js';
export {
  PaystackProvider,
  createPaystackProvider,
  buildChargeBody,
  clampExpiry,
  syntheticCustomerEmail,
  toVerifiedPayment,
  paystackEventsFromBody,
  DEFAULT_CUSTOMER_EMAIL_DOMAIN,
  PWT_MIN_EXPIRY_MS,
  PWT_MAX_EXPIRY_MS,
  type ChargeBodyOptions,
  type PaystackProviderOptions,
  type PaystackTransaction,
} from './paystack/provider.js';
export { PaystackHttp, PAYSTACK_BASE_URL, type PaystackEnvelope } from './paystack/http.js';
export {
  verifyPaystackWebhook,
  parseSigningSecrets,
  signPaystackLegacy,
  signPaystackV2,
  signatureFormat,
  PAYSTACK_IPS,
  MAX_SKEW_S,
  LEGACY_SIGNATURE_HEADER,
  V2_SIGNATURE_HEADER,
  V2_TIMESTAMP_HEADER,
} from './paystack/webhook.js';
export { FakeProvider, FAKE_WEBHOOK_SECRET, type FakeProviderOptions } from './fake.js';

const registry = new Map<ProviderName, PaymentProvider>();

/** Register an adapter at process start (or a fake in tests). Replaces any earlier one with the same name. */
export function registerProvider(p: PaymentProvider): void {
  registry.set(p.name, p);
}

/** Remove all registered adapters (tests). */
export function clearProviders(): void {
  registry.clear();
}

/** The adapter for a shop's `payment_provider` (default 'paystack'). */
export function getProvider(name: ProviderName): PaymentProvider {
  const p = registry.get(name);
  if (!p) throw new NotImplementedError(`payments provider "${name}"`, name === 'monnify' ? 'Stage 2' : 'WP-05');
  return p;
}

/** Register the configured adapters unless something (a test fake) is registered already. Idempotent. */
export function ensurePaymentProviders(deps: {
  config: Pick<Config, 'PAYSTACK_SECRET_KEY' | 'PAYSTACK_WEBHOOK_SECRET' | 'ID_HASH_KEY' | 'PAYSTACK_EMAIL_DOMAIN'>;
  logger?: Logger;
  clock?: Clock;
}): void {
  if (!registry.has('paystack')) registerProvider(createPaystackProvider(deps.config, { logger: deps.logger, clock: deps.clock }));
}
