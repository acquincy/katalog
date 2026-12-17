/**
 * WP-05 contract tests: PaystackProvider against recorded-shape fixtures through an undici MockAgent
 * (KATALOG.md §9.2, §9.5, §9.6, §9.9, §9.14, §13.7.2). No network.
 */
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MockAgent } from 'undici';
import { createHmac } from 'node:crypto';
import { FakeClock, kobo } from '@katalog/platform';
import {
  buildChargeBody,
  DEFAULT_CUSTOMER_EMAIL_DOMAIN,
  syntheticCustomerEmail,
  PAYSTACK_BASE_URL,
  PaystackProvider,
  ProviderError,
  signPaystackLegacy,
  signPaystackV2,
  WebhookSignatureError,
  type TransferAccountRequest,
  type VerifiedPayment,
} from '@katalog/payments';

const SK = 'sk_test_placeholder_not_a_real_key';
const fx = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../fixtures/paystack/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;
const raw = (name: string): Buffer => readFileSync(new URL(`../fixtures/paystack/${name}.json`, import.meta.url));

const NOW = new Date('2026-12-17T13:45:00.000Z');
const ID_HASH_KEY = 'test-id-hash-key-placeholder-not-a-secret-0000000000';
const TUNDE_ID = '0193f6a0-0000-7000-8000-0000000000c1';
/** D-29: c + first 20 hex of HMAC-SHA256(ID_HASH_KEY, "paystack-email:" + customer_id). */
const TUNDE_EMAIL = `c${createHmac('sha256', ID_HASH_KEY).update(`paystack-email:${TUNDE_ID}`).digest('hex').slice(0, 20)}@customers.katalog.ng`;
const OPTS = { idHashKey: ID_HASH_KEY };

const request = (over: Partial<TransferAccountRequest> = {}): TransferAccountRequest => ({
  idempotencyKey: 'pay:issue:0193f6a0-0000-7000-8000-00000000aaaa:1',
  reference: 'KT-4821-1',
  amount: kobo(3_500_000),
  expiresAt: new Date(NOW.getTime() + 60 * 60_000),
  sellerSettlement: { subaccountCode: 'ACCT_amakastyles01' },
  katalogFee: kobo(52_500),
  feeBearer: 'seller',
  customer: { id: TUNDE_ID, waId: '2348031234567', displayName: 'Tunde' },
  metadata: { orderCode: 'KT-4821', shopId: '0193f6a0-0000-7000-8000-000000000001', attempt: 1 },
  ...over,
});

let agent: MockAgent;
let provider: PaystackProvider;
const pool = () => agent.get(PAYSTACK_BASE_URL);

beforeEach(() => {
  agent = new MockAgent();
  agent.disableNetConnect();
  provider = new PaystackProvider({
    secretKey: SK,
    idHashKey: ID_HASH_KEY,
    webhookSigningSecrets: { k1: 'whsec_placeholder' },
    dispatcher: agent,
    clock: new FakeClock(NOW),
  });
});
afterEach(async () => {
  agent.assertNoPendingInterceptors();
  await agent.close();
});

describe('issueTransferAccount - POST /charge with the split (§9.5, §9.9)', () => {
  it('sends bank_transfer + amount in kobo + subaccount + transaction_charge + bearer + metadata + pseudonymous email', async () => {
    let sent: Record<string, unknown> | undefined;
    let auth: string | undefined;
    pool()
      .intercept({ path: '/charge', method: 'POST' })
      .reply(200, (opts) => {
        sent = JSON.parse(String(opts.body)) as Record<string, unknown>;
        auth = (opts.headers as Record<string, string>).authorization;
        return fx('charge.bank_transfer.response');
      });
    const acct = await provider.issueTransferAccount(request());
    expect(sent).toEqual({
      email: TUNDE_EMAIL,
      amount: 3_500_000,
      currency: 'NGN',
      reference: 'KT-4821-1',
      bank_transfer: { account_expires_at: '2026-12-17T14:45:00.000Z' },
      subaccount: 'ACCT_amakastyles01',
      transaction_charge: 52_500,
      bearer: 'subaccount',
      metadata: { order_code: 'KT-4821', shop_id: '0193f6a0-0000-7000-8000-000000000001', attempt: 1, idempotency_key: 'pay:issue:0193f6a0-0000-7000-8000-00000000aaaa:1' },
    });
    expect(auth).toBe(`Bearer ${SK}`);
    // D-29: no phone number (or name) in any field sent to Paystack.
    expect(JSON.stringify(sent)).not.toContain('2348031234567');
    expect(JSON.stringify(sent)).not.toContain('Tunde');
    expect(Number.isInteger(sent!.amount) && Number.isInteger(sent!.transaction_charge)).toBe(true);
    expect(acct).toEqual({
      provider: 'paystack',
      providerRef: 'KT-4821-1',
      bankName: 'Wema Bank',
      accountNumber: '9912345678',
      accountName: 'KATALOG/AMAKA STYLES',
      amount: 3_500_000,
      expiresAt: new Date('2026-12-17T14:45:00.000Z'),
    });
  });

  it('clamps expiry to 15 min..8 h; Katalog-bears-fee maps to bearer "account"', () => {
    const short = buildChargeBody(request({ expiresAt: new Date(NOW.getTime() + 60_000) }), NOW, OPTS);
    expect((short.bank_transfer as { account_expires_at: string }).account_expires_at).toBe('2026-12-17T14:00:00.000Z');
    const long = buildChargeBody(request({ expiresAt: new Date(NOW.getTime() + 48 * 3_600_000) }), NOW, OPTS);
    expect((long.bank_transfer as { account_expires_at: string }).account_expires_at).toBe('2026-12-17T21:45:00.000Z');
    expect(buildChargeBody(request({ feeBearer: 'katalog' }), NOW, OPTS).bearer).toBe('account');
  });

  it('D-29: the email is a keyed pseudonym of the customer id - same for phone and BSUID-only customers, no phone sent', () => {
    expect(syntheticCustomerEmail(TUNDE_ID, ID_HASH_KEY)).toBe(TUNDE_EMAIL);
    expect(TUNDE_EMAIL).toMatch(/^c[0-9a-f]{20}@customers\.katalog\.ng$/);
    expect(DEFAULT_CUSTOMER_EMAIL_DOMAIN).toBe('customers.katalog.ng');
    // A BSUID-only customer (F28) gets the same kind of address; neither the BSUID nor a phone appears anywhere.
    const chiId = '0193f6a0-0000-7000-8000-0000000000c2';
    const b = buildChargeBody(request({ customer: { id: chiId, bsuid: 'NG.abc123', displayName: 'Chi' } }), NOW, OPTS);
    expect(b.email).toBe(syntheticCustomerEmail(chiId, ID_HASH_KEY));
    expect(b.email).toMatch(/^c[0-9a-f]{20}@customers\.katalog\.ng$/);
    expect(JSON.stringify(b)).not.toMatch(/NG\.abc123|Chi/);
    const p = buildChargeBody(request(), NOW, OPTS);
    expect(p.email).toBe(TUNDE_EMAIL);
    expect(JSON.stringify(p)).not.toContain('2348031234567');
    // Stable per customer, different per customer and per key; configurable domain.
    expect(syntheticCustomerEmail(TUNDE_ID, ID_HASH_KEY)).toBe(syntheticCustomerEmail(TUNDE_ID, ID_HASH_KEY));
    expect(syntheticCustomerEmail(chiId, ID_HASH_KEY)).not.toBe(TUNDE_EMAIL);
    expect(syntheticCustomerEmail(TUNDE_ID, 'another-key')).not.toBe(TUNDE_EMAIL);
    expect(buildChargeBody(request(), NOW, { ...OPTS, emailDomain: 'pay.example.test' }).email).toBe(TUNDE_EMAIL.replace('customers.katalog.ng', 'pay.example.test'));
    expect(() => syntheticCustomerEmail('', ID_HASH_KEY)).toThrow();
    expect(() => syntheticCustomerEmail(TUNDE_ID, '')).toThrow();
  });

  it('refuses floats, a fee >= amount, and a missing subaccount (Katalog never holds funds)', () => {
    expect(() => buildChargeBody(request({ amount: 3_500_000.5 as never }), NOW, OPTS)).toThrow();
    expect(() => buildChargeBody(request({ katalogFee: kobo(3_500_000) }), NOW, OPTS)).toThrow();
    expect(() => buildChargeBody(request({ sellerSettlement: { subaccountCode: '' } }), NOW, OPTS)).toThrow(/subaccount/);
  });

  it('duplicate reference (retried create) -> fetches the existing account, never a second one', async () => {
    pool().intercept({ path: '/charge', method: 'POST' }).reply(400, fx('charge.duplicate_reference.response'));
    pool().intercept({ path: '/charge/KT-4821-1', method: 'GET' }).reply(200, fx('charge.pending.response'));
    const acct = await provider.issueTransferAccount(request());
    expect(acct.accountNumber).toBe('9912345678');
    expect(acct.providerRef).toBe('KT-4821-1');
  });

  it('maps errors to actions: 5xx retryable, 401 not, bad account number -> invalid_response', async () => {
    pool().intercept({ path: '/charge', method: 'POST' }).reply(503, { status: false, message: 'Service unavailable' });
    await expect(provider.issueTransferAccount(request())).rejects.toMatchObject({ code: 'server', retryable: true });
    pool().intercept({ path: '/charge', method: 'POST' }).reply(401, { status: false, message: 'Invalid key' });
    await expect(provider.issueTransferAccount(request())).rejects.toMatchObject({ code: 'unauthorized', retryable: false });
    const bad = fx('charge.bank_transfer.response');
    (bad.data as Record<string, unknown>).account_number = '12345';
    pool().intercept({ path: '/charge', method: 'POST' }).reply(200, bad);
    await expect(provider.issueTransferAccount(request())).rejects.toMatchObject({ code: 'invalid_response' });
    const err = await provider.issueTransferAccount(request()).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(String((err as Error).message)).not.toContain(SK);
  });
});

describe('verifyPayment - GET /transaction/verify/:reference (§9.6 gate 3)', () => {
  it('maps success to a VerifiedPayment in integer kobo with payer details and split in raw', async () => {
    pool().intercept({ path: '/transaction/verify/KT-4821-1', method: 'GET' }).reply(200, fx('verify.success.response'));
    const v = (await provider.verifyPayment('KT-4821-1')) as VerifiedPayment;
    expect(v).toMatchObject({
      provider: 'paystack',
      providerReference: 'KT-4821-1',
      accountReference: 'KT-4821-1',
      status: 'successful',
      amountReceived: 3_500_000,
      currency: 'NGN',
      providerFee: 62_500,
      payerName: 'TUNDE BAKARE',
      payerBank: 'OPay',
      paidAt: new Date('2026-12-17T13:52:11.000Z'),
    });
    expect((v.raw as { fees_split: { integration: number } }).fees_split.integration).toBe(52_500);
  });

  it.each([
    ['failed', 'failed'],
    ['reversed', 'reversed'],
    ['abandoned', 'pending'],
    ['ongoing', 'pending'],
    ['processing', 'pending'],
  ] as const)('status %s -> %s', async (paystackStatus, expected) => {
    const body = fx('verify.success.response');
    (body.data as Record<string, unknown>).status = paystackStatus;
    pool().intercept({ path: '/transaction/verify/KT-4821-1', method: 'GET' }).reply(200, body);
    expect((await provider.verifyPayment('KT-4821-1'))?.status).toBe(expected);
  });

  it('404 -> null; non-NGN, float amounts and a different reference are invalid responses', async () => {
    pool().intercept({ path: '/transaction/verify/KT-9999-1', method: 'GET' }).reply(404, fx('verify.not_found.response'));
    expect(await provider.verifyPayment('KT-9999-1')).toBeNull();
    for (const patch of [{ currency: 'USD' }, { amount: 3_500_000.5 }, { reference: 'KT-4821-2' }]) {
      const body = fx('verify.success.response');
      Object.assign(body.data as Record<string, unknown>, patch);
      pool().intercept({ path: '/transaction/verify/KT-4821-1', method: 'GET' }).reply(200, body);
      await expect(provider.verifyPayment('KT-4821-1')).rejects.toMatchObject({ code: 'invalid_response' });
    }
  });
});

describe('parseWebhook (§9.6) - signature first, then normalised events', () => {
  it('legacy valid -> payment event carrying only the reference', () => {
    const body = raw('webhook.charge.success');
    expect(provider.parseWebhook(body, { 'x-paystack-signature': signPaystackLegacy(body, SK) }, '127.0.0.1')).toEqual([{ kind: 'payment', reference: 'KT-4821-1' }]);
  });

  it('v2 valid -> same event', () => {
    const body = raw('webhook.charge.success');
    const h = signPaystackV2(body, 'whsec_placeholder', 'k1', Math.floor(NOW.getTime() / 1000));
    expect(provider.parseWebhook(body, { 'x-paystack-signature': h }, '127.0.0.1')).toEqual([{ kind: 'payment', reference: 'KT-4821-1' }]);
  });

  it('invalid or missing signature -> WebhookSignatureError', () => {
    const body = raw('webhook.charge.success');
    expect(() => provider.parseWebhook(body, { 'x-paystack-signature': signPaystackLegacy(body, 'sk_test_wrong') }, '1.2.3.4')).toThrow(WebhookSignatureError);
    expect(() => provider.parseWebhook(body, {}, '1.2.3.4')).toThrow(WebhookSignatureError);
  });

  it('refund and unrelated events', () => {
    const refund = raw('webhook.refund.processed');
    expect(provider.parseWebhook(refund, { 'x-paystack-signature': signPaystackLegacy(refund, SK) }, '')).toEqual([{ kind: 'refund', refundRef: '1200345', status: 'processed' }]);
    const transfer = raw('webhook.transfer.success');
    expect(provider.parseWebhook(transfer, { 'x-paystack-signature': signPaystackLegacy(transfer, SK) }, '')).toEqual([{ kind: 'ignored', type: 'transfer.success' }]);
  });
});

describe('the rest of the §9.14 surface', () => {
  it('resolveBankAccount, createSellerSubaccount, refund', async () => {
    pool().intercept({ path: '/bank/resolve?account_number=0123454412&bank_code=058', method: 'GET' }).reply(200, fx('bank.resolve.response'));
    expect(await provider.resolveBankAccount('058', '0123454412')).toEqual({ accountName: 'AMAKA OBI' });

    let sub: Record<string, unknown> | undefined;
    pool()
      .intercept({ path: '/subaccount', method: 'POST' })
      .reply(200, (o) => ((sub = JSON.parse(String(o.body)) as Record<string, unknown>), fx('subaccount.create.response')));
    expect(await provider.createSellerSubaccount({ shopId: 's1', businessName: 'Amaka Styles', bankCode: '058', accountNumber: '0123454412', katalogPercent: 1.5 })).toEqual({
      subaccountCode: 'ACCT_amakastyles01',
    });
    expect(sub).toMatchObject({ business_name: 'Amaka Styles', settlement_bank: '058', account_number: '0123454412', percentage_charge: 1.5 });

    let ref: Record<string, unknown> | undefined;
    pool()
      .intercept({ path: '/refund', method: 'POST' })
      .reply(200, (o) => ((ref = JSON.parse(String(o.body)) as Record<string, unknown>), fx('refund.create.response')));
    expect(await provider.refund({ idempotencyKey: 'pay:refund:p1:1', providerReference: 'KT-4821-1', amount: kobo(350_000), reason: 'O1 overpayment' })).toEqual({
      refundRef: '1200345',
      status: 'pending',
    });
    expect(ref).toEqual({ transaction: 'KT-4821-1', amount: 350_000, merchant_note: 'O1 overpayment' });
  });

  it('listSuccessfulPayments follows pagination', async () => {
    pool().intercept({ path: (p) => p.startsWith('/transaction?') && p.includes('page=1'), method: 'GET' }).reply(200, fx('transaction.list.page1'));
    pool().intercept({ path: (p) => p.startsWith('/transaction?') && p.includes('page=2'), method: 'GET' }).reply(200, fx('transaction.list.page2'));
    const refs: string[] = [];
    for await (const p of provider.listSuccessfulPayments(new Date('2026-12-17T00:00:00Z'), new Date('2026-12-18T00:00:00Z'))) refs.push(p.providerReference);
    expect(refs).toEqual(['KT-4821-1', 'KT-4822-1', 'KT-4823-2']);
  });

  it('health: up / degraded on 429 / down on 5xx', async () => {
    pool().intercept({ path: (p) => p.startsWith('/bank?'), method: 'GET' }).reply(200, { status: true, message: 'ok', data: [] });
    expect(await provider.health()).toBe('up');
    pool().intercept({ path: (p) => p.startsWith('/bank?'), method: 'GET' }).reply(429, { status: false, message: 'Too many' });
    expect(await provider.health()).toBe('degraded');
    pool().intercept({ path: (p) => p.startsWith('/bank?'), method: 'GET' }).reply(500, { status: false, message: 'oops' });
    expect(await provider.health()).toBe('down');
  });

  it('closeTransferAccount is a best-effort no-op (PwT accounts expire on their own)', async () => {
    await expect(provider.closeTransferAccount('KT-4821-1')).resolves.toBeUndefined();
  });

  it('refuses a key that is not sk_test_/sk_live_', () => {
    expect(() => new PaystackProvider({ secretKey: 'pk_test_x', idHashKey: ID_HASH_KEY })).toThrow();
    expect(() => new PaystackProvider({ secretKey: SK, idHashKey: '' })).toThrow(/idHashKey/);
  });
});
