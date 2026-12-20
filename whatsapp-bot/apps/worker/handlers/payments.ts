/**
 * Queue `payments` (KATALOG.md §13.2, §9.5-9.7): verify endpoint -> payment CAS -> matching -> order transition
 * (through the orders port) -> outbox `payment.received`. 10 attempts, exp 5 s -> 30 min; exhaustion dead-letters
 * and pages ops (money is involved, §6.9). Wiring only - the logic is @katalog/payments verifyAndApplyPayment.
 */
import { QUEUES } from '@katalog/platform';
import {
  ensurePaymentProviders,
  getOrdersPaymentPort,
  getProvider,
  verifyAndApplyPayment,
  type PaymentVerifyJob,
  type ProviderName,
} from '@katalog/payments';
import type { RegisterHandler } from '../deps.js';

/** Back-compat alias for the job payload. */
export type PaymentJob = PaymentVerifyJob;

const PROVIDERS: readonly ProviderName[] = ['paystack', 'monnify', 'flutterwave', 'manual'];
const SOURCES: readonly PaymentVerifyJob['source'][] = ['webhook', 'reconciliation', 'customer_tap'];

export function parsePaymentJob(data: unknown): PaymentVerifyJob | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.provider !== 'string' || !PROVIDERS.includes(d.provider as ProviderName)) return null;
  if (typeof d.reference !== 'string' || d.reference.length === 0 || d.reference.length > 100) return null;
  const source = SOURCES.includes(d.source as PaymentVerifyJob['source']) ? (d.source as PaymentVerifyJob['source']) : 'webhook';
  return { provider: d.provider as ProviderName, reference: d.reference, source };
}

export const registerPayments: RegisterHandler = ({ config, db, queues, logger, clock }) => {
  ensurePaymentProviders({ config, logger, clock });
  queues.process<unknown>(
    QUEUES.payments,
    async (job) => {
      const data = parsePaymentJob(job.data);
      if (!data) {
        // A malformed job never becomes valid by retrying: log and drop.
        logger.error({ evt: 'worker.payments.invalid_job', jobId: job.id });
        return;
      }
      const r = await verifyAndApplyPayment({ db, logger, orders: getOrdersPaymentPort() }, getProvider(data.provider), data.reference, {
        source: data.source,
      });
      logger.info({ evt: 'worker.payments.done', jobId: job.id, provider: data.provider, reference: data.reference, outcome: r.outcome });
    },
    { concurrency: 4 },
  );
};
