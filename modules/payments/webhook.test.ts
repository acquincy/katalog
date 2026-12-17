/** §9.6 gate 1: Paystack webhook signatures - legacy + v2, timing-safe, replay window, rotation, IP allowlist. */
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ANY_KEY_ID,
  PAYSTACK_IPS,
  parseSigningSecrets,
  signatureFormat,
  signPaystackLegacy,
  signPaystackV2,
  verifyPaystackWebhook,
  V2_SIGNATURE_HEADER,
  V2_TIMESTAMP_HEADER,
} from './paystack/webhook.js';

const SK = 'sk_test_placeholder_not_a_real_key';
const WHSEC = 'whsec_placeholder_signing_secret';
const body = Buffer.from('{"event":"charge.success","data":{"reference":"KT-4821-1","amount":3500000}}');
const NOW = 1_797_000_000;
const cfg = (over: Partial<Parameters<typeof verifyPaystackWebhook>[2]> = {}) => ({
  secretKey: SK,
  signingSecrets: { k1: WHSEC },
  enforceIp: false,
  sourceIp: '127.0.0.1',
  nowS: NOW,
  ...over,
});

describe('legacy x-paystack-signature (hex HMAC-SHA512 of the raw body with the secret key)', () => {
  it('accepts a valid signature (upper or lower case hex)', () => {
    const sig = signPaystackLegacy(body, SK);
    expect(sig).toBe(createHmac('sha512', SK).update(body).digest('hex'));
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': sig }, cfg())).toBe(true);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': sig.toUpperCase() }, cfg())).toBe(true);
    expect(signatureFormat({ 'x-paystack-signature': sig })).toBe('legacy');
  });

  it('rejects a wrong key, a tampered body, a truncated signature and a missing header', () => {
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackLegacy(body, 'sk_test_other') }, cfg())).toBe(false);
    const tampered = Buffer.from(body.toString().replace('3500000', '3500001'));
    expect(verifyPaystackWebhook(tampered, { 'x-paystack-signature': signPaystackLegacy(body, SK) }, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackLegacy(body, SK).slice(0, 64) }, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, {}, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': '' }, cfg())).toBe(false);
  });

  it('is computed over the exact bytes - re-serialised JSON fails', () => {
    const pretty = Buffer.from(JSON.stringify(JSON.parse(body.toString()), null, 2));
    expect(verifyPaystackWebhook(pretty, { 'x-paystack-signature': signPaystackLegacy(body, SK) }, cfg())).toBe(false);
  });
});

describe('v2 timestamped v1=<keyid>:<sig> signatures', () => {
  it('accepts t=<ts> inside the signature header, in the legacy header name (as §9.6 falls back to)', () => {
    const h = signPaystackV2(body, WHSEC, 'k1', NOW);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': h }, cfg())).toBe(true);
    expect(signatureFormat({ 'x-paystack-signature': h })).toBe('v2');
  });

  it('accepts a separate timestamp header and the dedicated v2 signature header', () => {
    const sig = createHmac('sha512', WHSEC).update(`${NOW}.`).update(body).digest('hex');
    expect(verifyPaystackWebhook(body, { [V2_TIMESTAMP_HEADER]: String(NOW), [V2_SIGNATURE_HEADER]: `v1=k1:${sig}` }, cfg())).toBe(true);
  });

  it('accepts a base64 digest (encoding unconfirmed, GATE: IDEA-WP-05-5)', () => {
    const sig = createHmac('sha512', WHSEC).update(`${NOW}.`).update(body).digest('base64');
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': `t=${NOW},v1=k1:${sig}` }, cfg())).toBe(true);
  });

  it('supports rotation: any listed key id that matches is enough; unknown key ids are skipped', () => {
    const old = signPaystackV2(body, 'whsec_old', 'k0', NOW).split(',')[1];
    const cur = signPaystackV2(body, WHSEC, 'k1', NOW).split(',')[1];
    const secrets = { k0: 'whsec_wrong', k1: WHSEC };
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': `t=${NOW},${old},${cur}` }, cfg({ signingSecrets: secrets }))).toBe(true);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackV2(body, WHSEC, 'k9', NOW) }, cfg())).toBe(false);
  });

  it('a bare secret (no key id mapping) is valid for any key id', () => {
    const h = signPaystackV2(body, WHSEC, 'whatever', NOW);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': h }, cfg({ signingSecrets: { [ANY_KEY_ID]: WHSEC } }))).toBe(true);
  });

  it('rejects outside the ±300 s replay window, a missing timestamp, and a legacy key used as v2 secret', () => {
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackV2(body, WHSEC, 'k1', NOW - 301) }, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackV2(body, WHSEC, 'k1', NOW + 301) }, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackV2(body, WHSEC, 'k1', NOW - 300) }, cfg())).toBe(true);
    const noTs = signPaystackV2(body, WHSEC, 'k1', NOW).replace(/^t=[0-9]+,/, '');
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': noTs }, cfg())).toBe(false);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': signPaystackV2(body, SK, 'k1', NOW) }, cfg())).toBe(false);
  });

  it('a v2 signature with the timestamp changed fails (timestamp is signed)', () => {
    const h = signPaystackV2(body, WHSEC, 'k1', NOW).replace(`t=${NOW}`, `t=${NOW - 1}`);
    expect(verifyPaystackWebhook(body, { 'x-paystack-signature': h }, cfg())).toBe(false);
  });
});

describe('optional source-IP allowlist and secret parsing', () => {
  it('enforceIp rejects unknown IPs even with a valid signature', () => {
    const h = { 'x-paystack-signature': signPaystackLegacy(body, SK) };
    expect(verifyPaystackWebhook(body, h, cfg({ enforceIp: true, sourceIp: '10.0.0.1' }))).toBe(false);
    expect(verifyPaystackWebhook(body, h, cfg({ enforceIp: true, sourceIp: [...PAYSTACK_IPS][0]! }))).toBe(true);
  });

  it('parseSigningSecrets handles empty, bare and key-id lists', () => {
    expect(parseSigningSecrets(undefined)).toEqual({});
    expect(parseSigningSecrets('whsec_a')).toEqual({ [ANY_KEY_ID]: 'whsec_a' });
    expect(parseSigningSecrets('k1=whsec_a, k2=whsec_b')).toEqual({ k1: 'whsec_a', k2: 'whsec_b' });
  });
});
