/**
 * Paystack webhook signature verification - KATALOG.md §9.6 (lines 3144-3189), §13.6 rule 4.
 *
 * Accepts BOTH formats; rawBody must be the exact bytes received (never a re-serialised JSON body):
 *  - Legacy: `x-paystack-signature` = hex(HMAC-SHA512(secretKey, rawBody)).
 *  - v2: a timestamp plus one or more `v1=<keyid>:<sig>` entries; sig = HMAC-SHA512(whsec_ secret, `${ts}.${rawBody}`),
 *    with a ±300 s replay window. Multiple key ids support secret rotation.
 * Every comparison is constant-time (crypto.timingSafeEqual on equal-length buffers).
 *
 * GATE: IDEA-WP-05-5 - §9.6 leaves the v2 header names, the encoding (hex vs base64) and the mapping of the
 * single PAYSTACK_WEBHOOK_SECRET (§13.5) to key ids as ⚠️ Verify. Until the spike answers it we:
 *  - read the timestamp from V2_TIMESTAMP_HEADER, or from a `t=<ts>` part of the signature header;
 *  - read the entries from V2_SIGNATURE_HEADER, falling back to `x-paystack-signature` (as §9.6 does);
 *  - accept a hex OR base64 digest;
 *  - parse PAYSTACK_WEBHOOK_SECRET as either one bare `whsec_...` (valid for any key id) or
 *    `keyid=whsec_...,keyid2=whsec_...` (rotation).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Paystack's published webhook source IPs (docs: /payments/webhooks), used only when enforceIp is on. */
export const PAYSTACK_IPS: ReadonlySet<string> = new Set(['52.31.139.75', '52.49.173.169', '52.214.14.220']);
export const MAX_SKEW_S = 300;
export const LEGACY_SIGNATURE_HEADER = 'x-paystack-signature';
/** Placeholder names until confirmed against the account's real webhooks (GATE: IDEA-WP-05-5). */
export const V2_TIMESTAMP_HEADER = 'x-paystack-timestamp';
export const V2_SIGNATURE_HEADER = 'x-paystack-signature-v2';
/** Key used in the signing-secret map for a bare secret that is valid for any key id. */
export const ANY_KEY_ID = '*';

export interface PaystackWebhookVerifyConfig {
  secretKey: string;
  signingSecrets: Record<string, string>;
  enforceIp: boolean;
  sourceIp: string;
  /** Unix seconds "now" (injected for tests; defaults to the system clock). */
  nowS?: number;
}

export type SignatureFormat = 'legacy' | 'v2';

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** `whsec_x` -> { '*': 'whsec_x' }; `k1=whsec_a,k2=whsec_b` -> { k1: ..., k2: ... }; empty -> {}. */
export function parseSigningSecrets(value: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!value) return out;
  const parts = value.split(',').map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq > 0 && !p.startsWith('whsec_')) out[p.slice(0, eq).trim()] = p.slice(eq + 1).trim();
    else out[ANY_KEY_ID] = p;
  }
  return out;
}

const header = (headers: Record<string, string | undefined>, name: string): string | undefined => {
  const v = headers[name] ?? headers[name.toLowerCase()];
  return v === undefined || v === '' ? undefined : v;
};

/** Which format a request claims to use (for logs and metrics only). */
export function signatureFormat(headers: Record<string, string | undefined>): SignatureFormat | null {
  const v2 = header(headers, V2_SIGNATURE_HEADER);
  const legacy = header(headers, LEGACY_SIGNATURE_HEADER);
  if (v2 || legacy?.includes('v1=')) return 'v2';
  if (legacy) return 'legacy';
  return null;
}

/** Legacy signature (tests, simulator, tools/replay-webhook). */
export function signPaystackLegacy(rawBody: Buffer | string, secretKey: string): string {
  return createHmac('sha512', secretKey).update(rawBody).digest('hex');
}

/** v2 signature header value `t=<ts>,v1=<keyid>:<hex>` (tests and tools only). */
export function signPaystackV2(rawBody: Buffer | string, secret: string, keyId: string, ts: number): string {
  const sig = createHmac('sha512', secret).update(`${ts}.`).update(rawBody).digest('hex');
  return `t=${ts},v1=${keyId}:${sig}`;
}

/** §9.6 verifyPaystackWebhook. Returns false on any doubt; never throws on hostile input. */
export function verifyPaystackWebhook(
  rawBody: Buffer,
  headers: Record<string, string | undefined>,
  cfg: PaystackWebhookVerifyConfig,
): boolean {
  if (cfg.enforceIp && !PAYSTACK_IPS.has(cfg.sourceIp)) return false;

  const legacy = header(headers, LEGACY_SIGNATURE_HEADER);
  const v2Header = header(headers, V2_SIGNATURE_HEADER);

  // Legacy: x-paystack-signature = hex(HMAC-SHA512(secretKey, rawBody))
  if (legacy && !legacy.includes('v1=') && !v2Header) {
    const expected = createHmac('sha512', cfg.secretKey).update(rawBody).digest('hex');
    return safeEqual(expected, legacy.trim().toLowerCase());
  }

  // v2: timestamp + one or more "v1=<keyid>:<sig>" entries
  const sigHeader = v2Header ?? legacy ?? '';
  const parts = sigHeader.split(/[,\s]+/).filter(Boolean);
  const tsPart = parts.find((p) => p.startsWith('t='))?.slice(2);
  const ts = header(headers, V2_TIMESTAMP_HEADER) ?? tsPart;
  if (!ts || !/^[0-9]{1,12}$/.test(ts)) return false;
  const nowS = cfg.nowS ?? Math.floor(Date.now() / 1000);
  if (Math.abs(nowS - Number(ts)) > MAX_SKEW_S) return false; // replay guard

  for (const part of parts) {
    const m = /^v1=([^:]+):(.+)$/.exec(part);
    if (!m) continue;
    const secret = cfg.signingSecrets[m[1]!] ?? cfg.signingSecrets[ANY_KEY_ID];
    if (!secret) continue;
    const mac = createHmac('sha512', secret).update(`${ts}.`).update(rawBody).digest();
    const given = m[2]!;
    // GATE: IDEA-WP-05-5 - encoding unconfirmed: accept hex (case-insensitive) or base64.
    if (safeEqual(mac.toString('hex'), given.toLowerCase()) || safeEqual(mac.toString('base64'), given)) return true;
  }
  return false;
}
