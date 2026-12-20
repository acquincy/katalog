/** WP-05 tools: replay signing matches the adapter's verification; the spike is a safe no-op without a test key. */
import { execFile, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { FakeClock } from '@katalog/platform';
import { PaystackProvider } from '@katalog/payments';
import { buildPaystackReplay } from './paystack.js';

const SK = 'sk_test_placeholder_not_a_real_key';
const root = fileURLToPath(new URL('../../', import.meta.url));
const execFileP = promisify(execFile);
const fx = (name: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../../test/fixtures/paystack/${name}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;

describe('tools/replay-webhook paystack', () => {
  it('signs the fixture so the real adapter accepts it (legacy and v2)', () => {
    const nowS = 1_797_000_000;
    const p = new PaystackProvider({ secretKey: SK, idHashKey: 'test-id-hash-key', webhookSigningSecrets: { k1: 'whsec_x' }, clock: new FakeClock(nowS * 1000) });
    const legacy = buildPaystackReplay({ event: 'charge.success', orderCode: 'KT-4821', attempt: 1, amountKobo: 3_400_000, secretKey: SK });
    expect(legacy.reference).toBe('KT-4821-1');
    expect(JSON.parse(legacy.rawBody.toString()).data).toMatchObject({ reference: 'KT-4821-1', amount: 3_400_000 });
    expect(p.parseWebhook(legacy.rawBody, legacy.headers, '127.0.0.1')).toEqual([{ kind: 'payment', reference: 'KT-4821-1' }]);
    const v2 = buildPaystackReplay({ event: 'charge.success', orderCode: 'KT-4821', attempt: 2, secretKey: SK, v2: { secret: 'whsec_x', keyId: 'k1', nowS } });
    expect(p.parseWebhook(v2.rawBody, v2.headers, '127.0.0.1')).toEqual([{ kind: 'payment', reference: 'KT-4821-2' }]);
  });
});

describe('tools/paystack-spike', () => {
  it('without a test key prints instructions and exits 0 (never calls Paystack)', () => {
    const tsx = fileURLToPath(new URL('../../node_modules/tsx/dist/cli.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [tsx, 'tools/paystack-spike.ts'], {
      cwd: root,
      env: { ...process.env, PAYSTACK_SECRET_KEY: '', PAYSTACK_TEST_SUBACCOUNT: '' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/SKIPPED/);
    expect(r.stdout).toMatch(/sk_test_/);
  }, 90_000);

  it('with a test key runs the whole spike against a stub Paystack and writes redacted evidence', async () => {
    const seen: string[] = [];
    let charges = 0;
    let chargeBody: Record<string, unknown> = {};
    const server = createServer((req, res) => {
      let data = '';
      req.on('data', (c: Buffer) => (data += c.toString()));
      req.on('end', () => {
        seen.push(`${req.method} ${req.url}`);
        const send = (status: number, body: unknown) => {
          res.writeHead(status, { 'content-type': 'application/json' });
          res.end(JSON.stringify(body));
        };
        if (req.headers.authorization !== 'Bearer sk_test_stub_key') return send(401, { status: false, message: 'Invalid key' });
        if (req.method === 'POST' && req.url === '/charge') {
          chargeBody = JSON.parse(data) as Record<string, unknown>;
          if (++charges > 1) return send(400, fx('charge.duplicate_reference.response'));
          const r = fx('charge.bank_transfer.response');
          (r.data as Record<string, unknown>).reference = chargeBody.reference;
          return send(200, r);
        }
        const ref = String(chargeBody.reference);
        if (req.method === 'GET' && req.url === `/charge/${ref}`) {
          const r = fx('charge.pending.response');
          (r.data as Record<string, unknown>).reference = ref;
          return send(200, r);
        }
        if (req.method === 'GET' && req.url === `/transaction/verify/${ref}`) {
          const r = fx('verify.success.response');
          Object.assign(r.data as Record<string, unknown>, { reference: ref, subaccount: { subaccount_code: 'ACCT_stub' } });
          return send(200, r);
        }
        send(404, { status: false, message: 'not found' });
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const port = (server.address() as AddressInfo).port;
    const outDir = mkdtempSync(join(tmpdir(), 'spike-'));
    try {
      const tsx = fileURLToPath(new URL('../../node_modules/tsx/dist/cli.mjs', import.meta.url));
      const { stdout } = await execFileP(
        process.execPath,
        [tsx, 'tools/paystack-spike.ts', '--subaccount', 'ACCT_stub', '--base-url', `http://127.0.0.1:${port}`, '--out-dir', outDir],
        { cwd: root, env: { ...process.env, PAYSTACK_SECRET_KEY: 'sk_test_stub_key' }, timeout: 60_000 },
      );
      expect(chargeBody).toMatchObject({ amount: 3_500_000, transaction_charge: 52_500, bearer: 'subaccount', subaccount: 'ACCT_stub', currency: 'NGN' });
      expect(chargeBody.email).toMatch(/^c[0-9a-f]{20}@customers\.katalog\.ng$/); // D-29
      expect(JSON.stringify(chargeBody)).not.toContain('2348031234567');
      expect(seen.filter((s) => s === 'POST /charge')).toHaveLength(2);
      expect(stdout).toMatch(/VERDICT: ACCEPTED AND SPLIT APPLIED/);
      expect(stdout).not.toContain('sk_test_stub_key');
      expect(stdout).not.toContain('9912345678'); // account numbers masked
      const files = readdirSync(outDir);
      expect(files).toHaveLength(1);
      const evidence = readFileSync(join(outDir, files[0]!), 'utf8');
      expect(evidence).toContain('******5678');
      expect(evidence).not.toContain('sk_test_stub_key');
      expect(evidence).not.toContain('2348031234567@');
    } finally {
      server.close();
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 90_000);

  it('refuses a live key', () => {
    const tsx = fileURLToPath(new URL('../../node_modules/tsx/dist/cli.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [tsx, 'tools/paystack-spike.ts'], {
      cwd: root,
      env: { ...process.env, PAYSTACK_SECRET_KEY: 'sk_live_not_a_real_key' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(r.status).toBe(1);
    expect(r.stdout).toMatch(/LIVE key/);
  }, 90_000);
});
