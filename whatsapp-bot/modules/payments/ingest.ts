/**
 * Payment webhook ingress - KATALOG.md §9.6 gates 1-2, §6.8.4, §13.6 rule 4 ("never block the webhook").
 *
 * verify signature over the RAW body (gate 1, throws WebhookSignatureError -> 401, nothing stored)
 *   -> persist: INSERT payments(pending, provider_reference) ON CONFLICT DO NOTHING (gate 2, idempotent)
 *   -> enqueue `payments` verify job (jobId per reference)
 *   -> 200.
 * No provider call and no business logic here: gate 3 (verify API) runs in the payments worker.
 *
 * A pending row needs `shop_id`, so it is inserted only when the reference maps to a virtual account we issued.
 * Unknown references are still enqueued; the worker sends them to ops review (GATE: IDEA-WP-05-4).
 * The raw-body archive to object storage (§9.6 line 3142) is not wired yet (GATE: IDEA-WP-05-8).
 */
import { sql } from 'kysely';
import { QUEUES, toJsonb, type Db, type Logger, type QueueSystem } from '@katalog/platform';
import type { PaymentProvider, ProviderName } from './provider.js';
import { verifyJobId } from './references.js';

export interface PaymentVerifyJob {
  provider: ProviderName;
  reference: string;
  source: 'webhook' | 'reconciliation' | 'customer_tap';
}

export interface IngestDeps {
  db: Db;
  queues: QueueSystem;
  logger: Logger;
}

export interface IngestResult {
  events: number;
  payments: number;
  inserted: number;
  duplicates: number;
  enqueued: number;
  unknownReferences: number;
  ignored: string[];
}

/** Fastify/Node headers -> the adapter's flat lowercase map. */
export function flattenHeaders(h: Record<string, string | string[] | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(h)) out[k.toLowerCase()] = Array.isArray(v) ? v.join(',') : v;
  return out;
}

function webhookData(rawBody: Buffer, reference: string): { event: string; data: Record<string, unknown> } {
  try {
    const b = JSON.parse(rawBody.toString('utf8')) as { event?: unknown; data?: unknown };
    const data = b.data && typeof b.data === 'object' ? (b.data as Record<string, unknown>) : {};
    return { event: String(b.event ?? ''), data: data.reference === reference ? data : { reference } };
  } catch {
    return { event: '', data: { reference } };
  }
}

export async function enqueueVerify(queues: QueueSystem, job: PaymentVerifyJob): Promise<void> {
  await queues.add<PaymentVerifyJob>(QUEUES.payments, 'verify', job, { jobId: verifyJobId(job.provider, job.reference) });
}

export async function ingestProviderWebhook(
  deps: IngestDeps,
  provider: PaymentProvider,
  rawBody: Buffer,
  headers: Record<string, string | undefined>,
  sourceIp: string,
): Promise<IngestResult> {
  const events = provider.parseWebhook(rawBody, headers, sourceIp); // gate 1 - throws WebhookSignatureError
  const r: IngestResult = { events: events.length, payments: 0, inserted: 0, duplicates: 0, enqueued: 0, unknownReferences: 0, ignored: [] };

  for (const ev of events) {
    if (ev.kind === 'ignored') {
      r.ignored.push(ev.type);
      continue;
    }
    if (ev.kind === 'refund' || ev.kind === 'settlement') {
      // Refund tracking and settlements are reconciled by WP-15 jobs (§9.8); acknowledge and log.
      deps.logger.info({ evt: `payments.webhook.${ev.kind}`, provider: provider.name, ...ev });
      continue;
    }
    r.payments++;
    const { event, data } = webhookData(rawBody, ev.reference);
    const claimed = typeof data.amount === 'number' && Number.isSafeInteger(data.amount) && data.amount >= 0 ? data.amount : 0;

    const outcome = await deps.db.transaction().execute(async (tx) => {
      const va = await tx
        .selectFrom('virtual_accounts')
        .select(['id', 'shop_id', 'amount_kobo'])
        .where('provider', '=', provider.name)
        .where('provider_ref', '=', ev.reference)
        .executeTakeFirst();
      if (!va) return 'unknown' as const;
      const ins = await tx
        .insertInto('payments')
        .values({
          shop_id: va.shop_id,
          virtual_account_id: va.id,
          provider: provider.name,
          provider_reference: ev.reference,
          status: 'pending',
          amount_expected_kobo: va.amount_kobo,
          amount_received_kobo: claimed, // unverified claim; overwritten by the verify result (§9.6 gate 3)
          raw: toJsonb({ source: 'webhook', event, data }),
          received_at: sql<Date>`now()`,
        })
        .onConflict((oc) => oc.columns(['provider', 'provider_reference']).doNothing())
        .returning('id')
        .executeTakeFirst();
      if (ins) return 'inserted' as const;
      const existing = await tx
        .selectFrom('payments')
        .select('status')
        .where('provider', '=', provider.name)
        .where('provider_reference', '=', ev.reference)
        .executeTakeFirstOrThrow();
      return existing.status === 'pending' ? ('pending_duplicate' as const) : ('done_duplicate' as const);
    });

    if (outcome === 'unknown') {
      r.unknownReferences++;
      deps.logger.warn({ evt: 'payments.webhook.unknown_reference', provider: provider.name, reference: ev.reference });
    } else if (outcome === 'inserted') {
      r.inserted++;
    } else {
      r.duplicates++;
    }
    // Duplicates of a finished payment are no-ops (§9.6 gate 2). Everything else is (re)enqueued; the queue
    // dedupes by jobId and the worker's CAS makes a second run a no-op.
    if (outcome !== 'done_duplicate') {
      await enqueueVerify(deps.queues, { provider: provider.name, reference: ev.reference, source: 'webhook' });
      r.enqueued++;
    }
  }
  return r;
}
