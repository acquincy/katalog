/**
 * Paystack part of `pnpm tools:replay-webhook` (KATALOG.md §13.4 step 5.4).
 *
 *   pnpm tools:replay-webhook paystack charge.success --order KT-4821 [--attempt 1] [--amount 3500000]
 *        [--url http://localhost:3000/webhooks/paystack] [--v2 --key-id k1] [--dry-run]
 *
 * Signs the fixture test/fixtures/paystack/webhook.<event>.json with PAYSTACK_SECRET_KEY (legacy) or
 * PAYSTACK_WEBHOOK_SECRET (--v2) and POSTs the exact bytes. The worker then calls the real test-mode
 * /transaction/verify/:reference, so create the charge in test mode first (tools/paystack-spike.ts).
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { fetch } from 'undici';
import { parseSigningSecrets, signPaystackLegacy, signPaystackV2, transferReference } from '@katalog/payments';

const FIXTURES = new URL('../../test/fixtures/paystack/', import.meta.url);

export function buildPaystackReplay(opts: {
  event: string;
  orderCode: string;
  attempt: number;
  amountKobo?: number;
  secretKey: string;
  v2?: { secret: string; keyId: string; nowS: number };
}): { rawBody: Buffer; headers: Record<string, string>; reference: string } {
  const body = JSON.parse(readFileSync(new URL(`webhook.${opts.event}.json`, FIXTURES), 'utf8')) as { event: string; data: Record<string, unknown> };
  const reference = transferReference(opts.orderCode, opts.attempt);
  body.data.reference = reference;
  if (opts.amountKobo !== undefined) {
    if (!Number.isSafeInteger(opts.amountKobo) || opts.amountKobo < 0) throw new Error('--amount is integer kobo');
    body.data.amount = opts.amountKobo;
  }
  if (body.data.metadata && typeof body.data.metadata === 'object') Object.assign(body.data.metadata, { order_code: opts.orderCode, attempt: opts.attempt });
  const rawBody = Buffer.from(JSON.stringify(body));
  const signature = opts.v2 ? signPaystackV2(rawBody, opts.v2.secret, opts.v2.keyId, opts.v2.nowS) : signPaystackLegacy(rawBody, opts.secretKey);
  return { rawBody, headers: { 'content-type': 'application/json', 'x-paystack-signature': signature }, reference };
}

export async function replayPaystack(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      order: { type: 'string' },
      attempt: { type: 'string', default: '1' },
      amount: { type: 'string' },
      url: { type: 'string', default: `http://localhost:${process.env.PORT ?? '3000'}/webhooks/paystack` },
      v2: { type: 'boolean', default: false },
      'key-id': { type: 'string', default: 'k1' },
      'dry-run': { type: 'boolean', default: false },
    },
  });
  const event = positionals[0] ?? 'charge.success';
  const key = process.env.PAYSTACK_SECRET_KEY ?? '';
  if (!values.order) {
    process.stdout.write('usage: pnpm tools:replay-webhook paystack charge.success --order KT-4821 [--attempt 1] [--amount 3500000] [--url ...] [--v2]\n');
    return 1;
  }
  if (!key.startsWith('sk_test_')) {
    process.stdout.write('PAYSTACK_SECRET_KEY must be a TEST key (sk_test_...) in .env.local - replaying signed webhooks against live is refused.\n');
    return 1;
  }
  let v2: { secret: string; keyId: string; nowS: number } | undefined;
  if (values.v2) {
    const secrets = parseSigningSecrets(process.env.PAYSTACK_WEBHOOK_SECRET);
    const secret = secrets[values['key-id']!] ?? secrets['*'];
    if (!secret) {
      process.stdout.write('--v2 needs PAYSTACK_WEBHOOK_SECRET (whsec_... or keyid=whsec_...).\n');
      return 1;
    }
    v2 = { secret, keyId: values['key-id']!, nowS: Math.floor(Date.now() / 1000) };
  }
  const r = buildPaystackReplay({
    event,
    orderCode: values.order,
    attempt: Number(values.attempt),
    amountKobo: values.amount !== undefined ? Number(values.amount) : undefined,
    secretKey: key,
    v2,
  });
  process.stdout.write(`${event} for ${r.reference} (${r.rawBody.length} bytes, ${v2 ? 'v2' : 'legacy'} signature) -> ${values.url}\n`);
  if (values['dry-run']) {
    process.stdout.write(r.rawBody.toString('utf8') + '\n');
    return 0;
  }
  const res = await fetch(values.url!, { method: 'POST', headers: r.headers, body: r.rawBody });
  process.stdout.write(`HTTP ${res.status}\n`);
  return res.status === 200 ? 0 : 1;
}
