/**
 * WP-05 week-1 load-bearing spike (KATALOG.md §0.4 step 2, §9.2 ⚠️ Verify (3), §13.4 step 5).
 *
 * Question: does a Paystack Charge API `bank_transfer` (Pay with Transfer) call accept `subaccount` +
 * `transaction_charge` + `bearer` and apply the split?
 *
 *   pnpm tools:paystack-spike                                   # prints instructions if no test key is set (exit 0)
 *   pnpm tools:paystack-spike --subaccount ACCT_xxx             # the spike
 *   pnpm tools:paystack-spike --create-subaccount --bank-code 057 --account-number 0000000000
 *   pnpm tools:paystack-spike --subaccount ACCT_xxx --wait 20   # then poll verify for up to 20 min while you pay
 *
 * Env: PAYSTACK_SECRET_KEY=sk_test_... (from .env.local; never committed), optional PAYSTACK_TEST_SUBACCOUNT.
 * Refuses sk_live_ keys. Writes redacted evidence to .data/paystack-spike/<time>-<reference>.json.
 * See tools/PAYSTACK-SPIKE.md. Result goes into the verify-answer idea. GATE: IDEA-WP-05-1
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { getGlobalDispatcher } from 'undici';
import { kobo, loadDotenv } from '@katalog/platform';
import {
  buildChargeBody,
  katalogFeeKobo,
  PaystackHttp,
  ProviderError,
  transferReference,
  type TransferAccountRequest,
} from '@katalog/payments';

const line = (s = '') => process.stdout.write(s + '\n');
const hr = () => line('-'.repeat(78));

const INSTRUCTIONS = `
Paystack Pay-with-Transfer split spike (KATALOG.md §9.2 ⚠️ Verify (3)) - SKIPPED: nothing to run yet.

To run it (about 10 minutes, see tools/PAYSTACK-SPIKE.md):
  1. Paystack dashboard -> switch to TEST mode -> Settings -> API Keys & Webhooks -> copy the test SECRET key.
  2. Put it in .env.local (never commit it):    PAYSTACK_SECRET_KEY=sk_test_...
  3. Either create a test subaccount here:      pnpm tools:paystack-spike --create-subaccount --bank-code 057 --account-number 0000000000
     or reuse one from the dashboard:           PAYSTACK_TEST_SUBACCOUNT=ACCT_... in .env.local (or --subaccount ACCT_...)
  4. Run:                                       pnpm tools:paystack-spike
`;

/** Mask anything that looks like an account number or email local part in printed/saved evidence. */
function redact(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
      if (/account_number|sender_bank_account_number/i.test(k) && typeof x === 'string') out[k] = `******${x.slice(-4)}`;
      else if (/email/i.test(k) && typeof x === 'string') out[k] = x.replace(/^[^@]+/, '<redacted>');
      else out[k] = redact(x);
    }
    return out;
  }
  return v;
}

const show = (label: string, v: unknown) => {
  line(`${label}:`);
  line(JSON.stringify(redact(v), null, 2));
};

async function call(http: PaystackHttp, label: string, method: 'GET' | 'POST', path: string, opts: { body?: unknown; query?: Record<string, string> } = {}) {
  try {
    const r = await http.request(label, method, path, { ...opts, allow404: true });
    return { ok: r.body.status === true, httpStatus: r.httpStatus, body: r.body as unknown, elapsedMs: r.elapsedMs };
  } catch (err) {
    if (err instanceof ProviderError) return { ok: false, httpStatus: err.httpStatus ?? 0, body: { error: err.code, message: err.message }, elapsedMs: 0 };
    throw err;
  }
}

async function main(): Promise<number> {
  loadDotenv();
  const { values } = parseArgs({
    options: {
      subaccount: { type: 'string' },
      'create-subaccount': { type: 'boolean', default: false },
      'bank-code': { type: 'string', default: '057' },
      'account-number': { type: 'string', default: '0000000000' },
      'business-name': { type: 'string', default: 'Amaka Styles (spike)' },
      'order-code': { type: 'string' },
      'amount-kobo': { type: 'string', default: '3500000' },
      'expires-minutes': { type: 'string', default: '60' },
      wait: { type: 'string', default: '0' },
      // test-only: point at a local stub instead of api.paystack.co, and write evidence elsewhere
      'base-url': { type: 'string' },
      'out-dir': { type: 'string' },
      help: { type: 'boolean', default: false },
    },
  });
  const key = process.env.PAYSTACK_SECRET_KEY ?? '';
  if (values.help || !key || key === 'sk_test_replace_me' || key.includes('placeholder')) {
    line(INSTRUCTIONS);
    return 0;
  }
  if (key.startsWith('sk_live_')) {
    line('REFUSED: PAYSTACK_SECRET_KEY is a LIVE key. The spike runs in Paystack TEST mode only (sk_test_...).');
    return 1;
  }
  if (!key.startsWith('sk_test_')) {
    line('PAYSTACK_SECRET_KEY must start with sk_test_. ' + INSTRUCTIONS);
    return 0;
  }
  const http = new PaystackHttp({ secretKey: key, timeoutMs: 20_000, baseUrl: values['base-url'] });
  const evidence: Record<string, unknown> = { spike: 'WP-05 PwT split', ranAt: new Date().toISOString(), mode: 'test' };

  line('Paystack Pay-with-Transfer split spike - TEST mode');
  hr();

  // ---- 1. seller subaccount ----
  let subaccount = values.subaccount ?? process.env.PAYSTACK_TEST_SUBACCOUNT ?? '';
  if (values['create-subaccount']) {
    const resolveR = await call(http, 'resolve', 'GET', '/bank/resolve', { query: { account_number: values['account-number']!, bank_code: values['bank-code']! } });
    show('GET /bank/resolve', resolveR);
    const subR = await call(http, 'subaccount', 'POST', '/subaccount', {
      body: { business_name: values['business-name'], settlement_bank: values['bank-code'], account_number: values['account-number'], percentage_charge: 1.5 },
    });
    show('POST /subaccount', subR);
    evidence.subaccount = { resolve: redact(resolveR), create: redact(subR) };
    subaccount = ((subR.body as { data?: { subaccount_code?: string } }).data?.subaccount_code ?? '') || subaccount;
    hr();
  }
  if (!subaccount) {
    line('No seller subaccount. Pass --subaccount ACCT_..., set PAYSTACK_TEST_SUBACCOUNT, or use --create-subaccount.');
    line(INSTRUCTIONS);
    return 0;
  }

  // ---- 2. the charge with the split ----
  const amount = kobo(Number(values['amount-kobo']));
  const orderCode = values['order-code'] ?? `KT-9${String(Date.now()).slice(-8)}`; // 9-prefixed: spike orders
  const reference = transferReference(orderCode, 1);
  const now = new Date();
  const req: TransferAccountRequest = {
    idempotencyKey: `pay:issue:spike-${orderCode}:1`,
    reference,
    amount,
    expiresAt: new Date(now.getTime() + Number(values['expires-minutes']) * 60_000),
    sellerSettlement: { subaccountCode: subaccount },
    katalogFee: katalogFeeKobo(amount, 'starter'),
    feeBearer: 'seller',
    customer: { id: 'spike-customer-tunde', waId: '2348031234567', displayName: 'Tunde (spike)' },
    metadata: { orderCode, shopId: 'spike-amaka-styles', attempt: 1 },
  };
  // D-29: pseudonymous email keyed by ID_HASH_KEY (a throwaway key if none is set - the spike customer is fake).
  const idHashKey = process.env.ID_HASH_KEY && !process.env.ID_HASH_KEY.startsWith('replace') ? process.env.ID_HASH_KEY : randomBytes(32).toString('hex');
  const body = buildChargeBody(req, now, { idHashKey, emailDomain: process.env.PAYSTACK_EMAIL_DOMAIN || undefined });
  show('POST /charge request body (exactly what the adapter sends)', body);
  const charge = await call(http, 'charge', 'POST', '/charge', { body });
  show(`POST /charge -> HTTP ${charge.httpStatus}`, charge.body);
  evidence.charge = { request: redact(body), response: redact(charge) };
  hr();

  // ---- 3. idempotency: same reference again, and the fetch-existing path the adapter relies on ----
  const dup = await call(http, 'charge-dup', 'POST', '/charge', { body });
  show(`POST /charge again with the same reference -> HTTP ${dup.httpStatus} (expect "Duplicate Transaction Reference")`, dup.body);
  const existing = await call(http, 'charge-get', 'GET', `/charge/${encodeURIComponent(reference)}`);
  show(`GET /charge/${reference} -> HTTP ${existing.httpStatus} (adapter assumes this returns the same account, GATE: IDEA-WP-05-7)`, existing.body);
  evidence.duplicate = { repeat: redact(dup), fetchExisting: redact(existing) };
  hr();

  // ---- 4. verify (pending until a transfer is made) ----
  const verifyPath = `/transaction/verify/${encodeURIComponent(reference)}`;
  let verify = await call(http, 'verify', 'GET', verifyPath);
  const waitMin = Number(values.wait);
  if (waitMin > 0) {
    const d = (charge.body as { data?: { account_number?: string; bank?: { name?: string } } }).data;
    line(`Waiting up to ${waitMin} min for a TEST transfer of ${amount} kobo to ${d?.bank?.name ?? '?'} ${d?.account_number ?? '?'} (use the dashboard / test-mode simulation)...`);
    const until = Date.now() + waitMin * 60_000;
    while (Date.now() < until) {
      const st = (verify.body as { data?: { status?: string } }).data?.status;
      if (st === 'success' || st === 'failed' || st === 'reversed') break;
      await new Promise((r) => setTimeout(r, 15_000));
      verify = await call(http, 'verify', 'GET', verifyPath);
      line(`  verify status: ${(verify.body as { data?: { status?: string } }).data?.status ?? 'n/a'}`);
    }
  }
  show(`GET ${verifyPath} -> HTTP ${verify.httpStatus}`, verify.body);
  evidence.verify = redact(verify);
  hr();

  // ---- 5. verdict ----
  const cd = (charge.body as { data?: Record<string, unknown> }).data ?? {};
  const vd = (verify.body as { data?: Record<string, unknown> }).data ?? {};
  const accountIssued = charge.ok && typeof cd.account_number === 'string';
  const subOnTxn = JSON.stringify(vd.subaccount ?? vd.split ?? '').includes(subaccount);
  const feesSplit = vd.fees_split as { integration?: number; subaccount?: number; paystack?: number } | undefined;
  const paid = vd.status === 'success';
  let verdict: string;
  if (!accountIssued) verdict = 'NOT ACCEPTED - /charge did not issue a PwT account with these split params (see message above). File as a blocking risk for the founder.';
  else if (paid && feesSplit && feesSplit.integration === req.katalogFee) verdict = 'ACCEPTED AND SPLIT APPLIED - integration share equals transaction_charge.';
  else if (paid) verdict = 'PAID - check fees_split / the dashboard split breakdown manually (fees_split missing or different).';
  else if (subOnTxn) verdict = 'ACCEPTED (account issued, subaccount attached to the transaction). Split amounts unproven until a test transfer lands: rerun with --wait.';
  else verdict = 'ACCOUNT ISSUED, but the subaccount is not visible on the transaction yet. Check the dashboard; rerun with --wait after paying.';
  evidence.verdict = verdict;
  evidence.expected = { amount, transaction_charge: req.katalogFee, bearer: 'subaccount', subaccount };
  line(`VERDICT: ${verdict}`);
  if (feesSplit) line(`fees_split: paystack=${feesSplit.paystack} integration(Katalog)=${feesSplit.integration} subaccount(seller)=${feesSplit.subaccount}`);
  hr();
  line('Check in the Paystack dashboard (TEST mode):');
  line(`  1. Transactions -> search "${reference}": channel bank_transfer, amount ${amount / 100} NGN.`);
  line(`  2. Open it -> Split / Subaccount section shows ${subaccount}; "Transaction charge" ${req.katalogFee / 100} NGN to the main account; bearer = subaccount.`);
  line('  3. After a test transfer: the subaccount share = amount - Paystack fee - transaction charge (§9.9 worked example).');
  line('  4. Name the account shows at name enquiry (cd.account_name above) - §9.5 ⚠️ Verify (trust signal).');
  line('  5. Note whether a receipt email was attempted to the synthetic address (§9.9 ⚠️ Verify) - Settings -> Preferences -> customer receipts OFF.');

  const dir = values['out-dir'] ? resolve(values['out-dir']) : resolve(process.cwd(), '.data', 'paystack-spike');
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, `${now.toISOString().replace(/[:.]/g, '-')}-${reference}.json`);
  writeFileSync(file, JSON.stringify(evidence, null, 2));
  line(`Evidence (redacted) written to ${file}`);
  line('Paste it into the verify-answer idea: governance/inbox/IDEA-WP-05-1-*.md (Evidence section).');
  return 0;
}

// Set exitCode and close undici's pooled sockets instead of process.exit(): exiting while keep-alive handles are
// closing trips a libuv assertion on Windows.
main()
  .then(
    (code) => (process.exitCode = code),
    (err: unknown) => {
      process.stderr.write(`paystack-spike failed: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
    },
  )
  .finally(() => getGlobalDispatcher().close().catch(() => undefined));
