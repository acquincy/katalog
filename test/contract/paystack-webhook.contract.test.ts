/**
 * WP-05 contract tests: POST /webhooks/paystack -> payments row -> `payments` queue -> verify (undici MockAgent,
 * recorded-shape fixtures) -> §9.7 matching -> order port -> outbox (KATALOG.md §9.5, §9.6, §9.7, §7.4).
 * PGlite + in-memory queue + Fastify inject; no Docker, no network.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MockAgent } from 'undici';
import type { FastifyInstance } from 'fastify';
import { createLogger, FakeClock, InMemoryQueueSystem, kobo, QUEUES, testConfig } from '@katalog/platform';
import {
  clearProviders,
  PAYSTACK_BASE_URL,
  PaystackProvider,
  registerProvider,
  saveVirtualAccount,
  setOrdersPaymentPort,
  signPaystackLegacy,
  verifyAndApplyPayment,
  verifyJobId,
} from '@katalog/payments';
import { createTestDb, type TestDb } from '@katalog/test-helpers';
import { buildApp } from '../../apps/web/app.js';
import { registerPayments } from '../../apps/worker/handlers/payments.js';
import { SqlTestOrdersPort } from '../helpers/orders-payment-port.js';

const config = testConfig();
const SK = config.PAYSTACK_SECRET_KEY;
const fx = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../fixtures/paystack/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;

let t: TestDb;
let app: FastifyInstance;
let queues: InMemoryQueueSystem;
let agent: MockAgent;
let port: SqlTestOrdersPort;
let provider: PaystackProvider;
const logs: string[] = [];
const clock = new FakeClock('2026-12-17T13:45:00.000Z');
const logger = createLogger({ level: 'debug', service: 'test' }, { write: (s: string) => void logs.push(s) });
let shopId: string;
let customerId: string;
let seq = 4800;

beforeAll(async () => {
  t = await createTestDb({ seed: true });
  shopId = t.seeded!.shops.AMK!;
  customerId = t.seeded!.customers['2348031234567']!;
  agent = new MockAgent();
  agent.disableNetConnect();
  clearProviders();
  provider = new PaystackProvider({ secretKey: SK, idHashKey: config.ID_HASH_KEY, dispatcher: agent, clock, logger });
  registerProvider(provider);
  queues = new InMemoryQueueSystem(clock);
  app = await buildApp({ config, db: t.db, queues, logger, clock });
  await app.ready();
  registerPayments({ config, db: t.db, queues, logger, clock });
});

afterAll(async () => {
  setOrdersPaymentPort(null);
  clearProviders();
  await app.close();
  await agent.close();
  await t.close();
});

beforeEach(() => {
  port = new SqlTestOrdersPort();
  setOrdersPaymentPort(port);
  logs.length = 0;
});

// ---------------------------------------------------------------------------------------------

async function createOrder(opts: { status?: 'awaiting_payment' | 'expired' | 'paid' | 'cancelled'; totalKobo?: number; vaStatus?: 'active' | 'expired' } = {}) {
  const code = `KT-${++seq}`;
  const total = opts.totalKobo ?? 3_500_000;
  const order = await t.db
    .insertInto('orders')
    .values({ shop_id: shopId, code, customer_id: customerId, status: opts.status ?? 'awaiting_payment', subtotal_kobo: total, idempotency_key: `checkout:test-${code}` })
    .returning(['id'])
    .executeTakeFirstOrThrow();
  const reference = await addAccount(order.id, code, 1, total, opts.vaStatus);
  return { orderId: order.id, code, reference };
}

async function addAccount(orderId: string, code: string, attempt: number, amount: number, status: 'active' | 'expired' = 'active') {
  const reference = `${code}-${attempt}`;
  await t.db.transaction().execute(async (tx) => {
    if (attempt > 1) await tx.updateTable('virtual_accounts').set({ status: 'closed' }).where('order_id', '=', orderId).where('status', '=', 'active').execute();
    const { id } = await saveVirtualAccount(tx, shopId, {
      orderId,
      account: {
        provider: 'paystack',
        providerRef: reference,
        bankName: 'Wema Bank',
        accountNumber: `99${String(seq).padStart(4, '0')}${String(attempt).padStart(4, '0')}`,
        accountName: 'KATALOG/AMAKA STYLES',
        amount: kobo(amount),
        expiresAt: new Date(clock.now().getTime() + 3_600_000),
      },
    });
    if (status !== 'active') await tx.updateTable('virtual_accounts').set({ status }).where('id', '=', id).execute();
  });
  return reference;
}

function webhookBody(reference: string, amount: number): string {
  const b = fx('webhook.charge.success');
  Object.assign(b.data as Record<string, unknown>, { reference, amount });
  return JSON.stringify(b);
}

const postWebhook = (raw: string, signature: string | null = signPaystackLegacy(raw, SK)) =>
  app.inject({
    method: 'POST',
    url: '/webhooks/paystack',
    payload: raw,
    headers: { 'content-type': 'application/json', ...(signature === null ? {} : { 'x-paystack-signature': signature }) },
    remoteAddress: '52.31.139.75',
  });

function mockVerify(reference: string, patch: Record<string, unknown> = {}, httpStatus = 200) {
  const body = httpStatus === 404 ? fx('verify.not_found.response') : fx('verify.success.response');
  if (httpStatus === 200) Object.assign(body.data as Record<string, unknown>, { reference, ...patch });
  agent.get(PAYSTACK_BASE_URL).intercept({ path: `/transaction/verify/${reference}`, method: 'GET' }).reply(httpStatus, body);
}

const payment = (reference: string) => t.db.selectFrom('payments').selectAll().where('provider_reference', '=', reference).executeTakeFirst();
const order = (id: string) => t.db.selectFrom('orders').selectAll().where('id', '=', id).executeTakeFirstOrThrow();
const va = (reference: string) => t.db.selectFrom('virtual_accounts').selectAll().where('provider_ref', '=', reference).executeTakeFirstOrThrow();
const events = (paymentId: string) => t.db.selectFrom('events').selectAll().where('aggregate_id', '=', paymentId).execute();
const opsRows = (target: string) =>
  t.db.selectFrom('audit_log').selectAll().where('action', '=', 'payment.ops_review').where('target_id', '=', target).execute();
const evtPayload = (e: { payload: unknown }) => e.payload as Record<string, unknown>;

/** Webhook in, worker run, return the state. */
async function payAndProcess(reference: string, webhookAmount: number, verifyPatch: Record<string, unknown> = {}) {
  mockVerify(reference, verifyPatch);
  const r = await postWebhook(webhookBody(reference, webhookAmount));
  expect(r.statusCode).toBe(200);
  await queues.runDue();
  return payment(reference);
}

// ---------------------------------------------------------------------------------------------

describe('gate 1 - signature', () => {
  it('valid legacy signature: 200, pending payments row inserted, verify job enqueued (no provider call in the request)', async () => {
    const { reference } = await createOrder();
    const r = await postWebhook(webhookBody(reference, 3_500_000));
    expect(r.statusCode).toBe(200);
    const p = await payment(reference);
    expect(p).toMatchObject({ shop_id: shopId, status: 'pending', amount_expected_kobo: 3_500_000, amount_received_kobo: 3_500_000, order_id: null, verified_at: null });
    expect(p!.raw).toMatchObject({ source: 'webhook', event: 'charge.success' });
    const job = queues.jobs(QUEUES.payments).find((j) => j.id === verifyJobId('paystack', reference));
    expect(job).toMatchObject({ state: 'waiting', data: { provider: 'paystack', reference, source: 'webhook' } });
    agent.assertNoPendingInterceptors(); // nothing called Paystack yet
    await queues.runDue().catch(() => undefined); // (no verify mocked: job fails + retries later; harmless)
  });

  it('invalid / missing signature: 401, nothing stored, nothing enqueued, source IP logged', async () => {
    const { reference } = await createOrder();
    const before = queues.jobs(QUEUES.payments).length;
    const raw = webhookBody(reference, 3_500_000);
    expect((await postWebhook(raw, signPaystackLegacy(raw, 'sk_test_attacker'))).statusCode).toBe(401);
    expect((await postWebhook(raw, null)).statusCode).toBe(401);
    expect((await postWebhook(raw.replace('3500000', '3500001'), signPaystackLegacy(raw, SK))).statusCode).toBe(401);
    expect(await payment(reference)).toBeUndefined();
    expect(queues.jobs(QUEUES.payments).length).toBe(before);
    expect(logs.join('\n')).toMatch(/payments\.webhook\.bad_signature.*52\.31\.139\.75/);
  });
});

describe('gate 2 - duplicates are no-ops', () => {
  it('the same webhook 3x -> one row, one job; after success a redelivery enqueues nothing and emits nothing', async () => {
    const { reference, orderId } = await createOrder();
    const raw = webhookBody(reference, 3_500_000);
    for (let i = 0; i < 3; i++) expect((await postWebhook(raw)).statusCode).toBe(200);
    expect(await t.db.selectFrom('payments').select('id').where('provider_reference', '=', reference).execute()).toHaveLength(1);
    expect(queues.jobs(QUEUES.payments).filter((j) => (j.data as { reference: string }).reference === reference)).toHaveLength(1);

    mockVerify(reference);
    await queues.runDue();
    const p = await payment(reference);
    expect(p!.status).toBe('successful');
    expect((await order(orderId)).status).toBe('paid');

    const jobsBefore = queues.jobs(QUEUES.payments).length;
    expect((await postWebhook(raw)).statusCode).toBe(200);
    expect(queues.jobs(QUEUES.payments).length).toBe(jobsBefore);
    // and a second worker run on the same reference is a no-op (CAS on status)
    mockVerify(reference);
    const again = await verifyAndApplyPayment({ db: t.db, logger, orders: port }, provider, reference);
    expect(again).toEqual({ outcome: 'duplicate', paymentId: p!.id });
    expect(await events(p!.id)).toHaveLength(1);
    expect(port.calls.filter((c) => c.method === 'markPaid')).toHaveLength(1);
  });
});

describe('gate 3 + §9.7 matching', () => {
  it('E1 exact: payment successful (verified values), order paid, VA paid, one payment.received, audit row', async () => {
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000);
    expect(p).toMatchObject({
      status: 'successful',
      order_id: orderId,
      amount_received_kobo: 3_500_000,
      fee_kobo: 62_500,
      is_partial: false,
      is_overpayment: false,
      payer_name: 'TUNDE BAKARE',
      payer_bank: 'OPay',
    });
    expect(p!.verified_at).toBeInstanceOf(Date);
    expect((p!.raw as { status: string }).status).toBe('success'); // raw = the VERIFIED payload
    expect((await order(orderId)).status).toBe('paid');
    expect((await va(reference)).status).toBe('paid');
    const ev = await events(p!.id);
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ type: 'payment.received', shop_id: shopId, aggregate_type: 'payment' });
    expect(evtPayload(ev[0]!)).toMatchObject({ rule: 'E1', orderId, amountReceivedKobo: 3_500_000, totalKobo: 3_500_000, outstandingKobo: 0, refund: null });
    const audit = await t.db.selectFrom('audit_log').selectAll().where('action', '=', 'payment.verified').where('target_id', '=', p!.id).execute();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ actor_type: 'provider', actor_id: 'paystack', via: 'webhook:paystack' });
  });

  it('verify mismatch - verified amount differs from the signed webhook claim: stays pending, ops review, no event, order untouched', async () => {
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000, { amount: 3_400_000 });
    expect(p!.status).toBe('pending');
    expect(await events(p!.id)).toHaveLength(0);
    expect((await order(orderId)).status).toBe('awaiting_payment');
    const ops = await opsRows(p!.id);
    expect(ops).toHaveLength(1);
    expect(ops[0]!.after).toMatchObject({ reason: 'amount_differs_from_webhook', claimedKobo: 3_500_000, verifiedKobo: 3_400_000 });
    expect(port.calls).toHaveLength(0);
  });

  it('verify mismatch - reference unknown to the provider (404): stays pending, ops review', async () => {
    const { reference } = await createOrder();
    mockVerify(reference, {}, 404);
    expect((await postWebhook(webhookBody(reference, 3_500_000))).statusCode).toBe(200);
    await queues.runDue();
    const p = await payment(reference);
    expect(p!.status).toBe('pending');
    expect((await opsRows(p!.id))[0]!.after).toMatchObject({ reason: 'not_found_at_provider' });
  });

  it('verify mismatch - a signed webhook for a reference we never issued: 200, no row, ops review', async () => {
    const reference = 'KT-999999-1';
    mockVerify(reference);
    expect((await postWebhook(webhookBody(reference, 3_500_000))).statusCode).toBe(200);
    expect(await payment(reference)).toBeUndefined();
    await queues.runDue();
    const ops = await opsRows(`paystack:${reference}`);
    expect(ops).toHaveLength(1);
    expect(ops[0]).toMatchObject({ shop_id: null });
    expect(ops[0]!.after).toMatchObject({ reason: 'reference_not_issued_by_us' });
  });

  it('verify says failed: payment failed, no order change, no event', async () => {
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000, { status: 'failed' });
    expect(p!.status).toBe('failed');
    expect((await order(orderId)).status).toBe('awaiting_payment');
    expect(await events(p!.id)).toHaveLength(0);
  });

  it('provider still pending: job retries with backoff, payment stays pending', async () => {
    const { reference } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000, { status: 'ongoing' });
    expect(p!.status).toBe('pending');
    const job = queues.jobs(QUEUES.payments).find((j) => j.id === verifyJobId('paystack', reference));
    expect(job).toMatchObject({ state: 'waiting', attemptsMade: 1 });
    expect(job!.lastError).toMatch(/still pending/);
  });

  it('U1 underpayment -> is_partial, order stays awaiting_payment (flag underpaid), outstanding ₦1,000; top-up account completes it (E1)', async () => {
    const { reference, orderId, code } = await createOrder();
    const p1 = await payAndProcess(reference, 3_400_000, { amount: 3_400_000 });
    expect(p1).toMatchObject({ status: 'successful', is_partial: true, is_overpayment: false, amount_received_kobo: 3_400_000 });
    const o1 = await order(orderId);
    expect(o1.status).toBe('awaiting_payment');
    expect(o1.flags).toEqual(['underpaid']);
    expect(port.calls).toEqual([{ method: 'holdForTopUp', args: expect.objectContaining({ extendMinutes: 60, flags: ['underpaid'] }) }]);
    expect(evtPayload((await events(p1!.id))[0]!)).toMatchObject({ rule: 'U1', outstandingKobo: 100_000, receivedSumKobo: 3_400_000, isPartial: true });
    expect((await va(reference)).status).toBe('active');

    // attempt 2 = top-up account for the remainder (issued by the issue-account consumer, WP-14)
    const ref2 = await addAccount(orderId, code, 2, 100_000);
    const p2 = await payAndProcess(ref2, 100_000, { amount: 100_000 });
    expect(p2).toMatchObject({ status: 'successful', is_partial: false });
    expect((await order(orderId)).status).toBe('paid');
    expect(evtPayload((await events(p2!.id))[0]!)).toMatchObject({ rule: 'E1', receivedSumKobo: 3_500_000, outstandingKobo: 0 });
  });

  it('O1 overpayment -> paid, is_overpayment, flag overpaid, surplus ₦3,500 refund due (auto)', async () => {
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_850_000, { amount: 3_850_000 });
    expect(p).toMatchObject({ status: 'successful', is_overpayment: true, is_partial: false });
    const o = await order(orderId);
    expect(o.status).toBe('paid');
    expect(o.flags).toEqual(['overpaid']);
    expect(evtPayload((await events(p!.id))[0]!)).toMatchObject({ rule: 'O1', refund: { amountKobo: 350_000, mode: 'auto', reason: 'overpayment' } });
    expect((await opsRows(p!.id))[0]!.after).toMatchObject({ reason: 'refund_due', amountKobo: 350_000 });
  });

  it('L1 late payment after expiry, stock still there -> expired → paid (re-reserved), flag late_payment', async () => {
    const { reference, orderId } = await createOrder({ status: 'expired', vaStatus: 'expired' });
    const p = await payAndProcess(reference, 3_500_000);
    expect(p!.status).toBe('successful');
    const o = await order(orderId);
    expect(o.status).toBe('paid');
    expect(o.flags).toEqual(['late_payment']);
    expect(port.calls[0]).toMatchObject({ method: 'markPaid', args: { from: 'expired' } });
    expect(evtPayload((await events(p!.id))[0]!)).toMatchObject({ rule: 'L1', refund: null });
    expect((await va(reference)).status).toBe('paid');
  });

  it('L2 late payment, stock gone -> expired → refunded, full refund due', async () => {
    port.stockAvailable = false;
    const { reference, orderId } = await createOrder({ status: 'expired', vaStatus: 'expired' });
    const p = await payAndProcess(reference, 3_500_000);
    expect(p!.status).toBe('successful');
    expect((await order(orderId)).status).toBe('refunded');
    expect(evtPayload((await events(p!.id))[0]!)).toMatchObject({ rule: 'L2', refund: { amountKobo: 3_500_000, reason: 'stock_gone' } });
    expect((await va(reference)).status).toBe('expired');
  });

  it('L3 late partial payment (D-30) -> stays expired, flags underpaid + late_payment, full refund of R due (auto)', async () => {
    const { reference, orderId } = await createOrder({ status: 'expired', vaStatus: 'expired' });
    const p = await payAndProcess(reference, 3_400_000, { amount: 3_400_000 });
    expect(p).toMatchObject({ status: 'successful', is_partial: true });
    const o = await order(orderId);
    expect(o.status).toBe('expired');
    expect([...o.flags].sort()).toEqual(['late_payment', 'underpaid']);
    expect(evtPayload((await events(p!.id))[0]!)).toMatchObject({ rule: 'L3', refund: { amountKobo: 3_400_000, mode: 'auto', reason: 'late_partial' } });
    expect((await opsRows(p!.id))[0]!.after).toMatchObject({ reason: 'refund_due', amountKobo: 3_400_000 });
    expect((await va(reference)).status).toBe('expired');
  });

  it('C1 payment for a cancelled order -> stays cancelled, refund in full', async () => {
    const { reference, orderId } = await createOrder({ status: 'cancelled' });
    const p = await payAndProcess(reference, 3_500_000);
    expect((await order(orderId)).status).toBe('cancelled');
    expect(evtPayload((await events(p!.id))[0]!)).toMatchObject({ rule: 'C1', refund: { amountKobo: 3_500_000, reason: 'order_closed' } });
  });

  it('F1 reversal after success -> payment reversed, ops review, order NOT auto-unshipped', async () => {
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000);
    expect(p!.status).toBe('successful');
    mockVerify(reference, { status: 'reversed' });
    expect(await verifyAndApplyPayment({ db: t.db, logger, orders: port }, provider, reference, { source: 'reconciliation' })).toEqual({ outcome: 'reversed', paymentId: p!.id });
    expect((await payment(reference))!.status).toBe('reversed');
    expect((await order(orderId)).status).toBe('paid');
    expect((await opsRows(p!.id)).map((r) => (r.after as { reason: string }).reason)).toContain('reversed_after_paid');
  });

  it('reconciliation finds a payment no webhook delivered -> same code path inserts and applies it', async () => {
    const { reference, orderId } = await createOrder();
    mockVerify(reference);
    const r = await verifyAndApplyPayment({ db: t.db, logger, orders: port }, provider, reference, { source: 'reconciliation' });
    expect(r).toMatchObject({ outcome: 'applied', rule: 'E1' });
    expect((await order(orderId)).status).toBe('paid');
    expect(logs.join('\n')).toMatch(/payments\.found_by_recon/);
  });

  it('without an orders port wired, nothing is marked paid: the job fails and retries (NotImplementedError)', async () => {
    setOrdersPaymentPort(null);
    const { reference, orderId } = await createOrder();
    const p = await payAndProcess(reference, 3_500_000);
    expect(p!.status).toBe('pending');
    expect((await order(orderId)).status).toBe('awaiting_payment');
    expect(queues.jobs(QUEUES.payments).find((j) => j.id === verifyJobId('paystack', reference))!.lastError).toMatch(/not implemented yet \(owner: WP-10\)/);
  });
});
