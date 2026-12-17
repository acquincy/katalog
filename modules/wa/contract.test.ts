import { describe, expect, it } from 'vitest';
import { signBody, STATUS_RANK, verifySignature } from './contract.js';
import { parseWebhook } from './parse.js';

describe('wa.verifySignature (§13.6 rule 4)', () => {
  const secret = 'test-app-secret-placeholder';
  const body = Buffer.from('{"object":"whatsapp_business_account","entry":[]}');

  it('accepts a correct X-Hub-Signature-256', () => {
    expect(verifySignature(body, signBody(body, secret), secret)).toBe(true);
  });
  it('rejects wrong secret, tampered body, missing/malformed headers', () => {
    expect(verifySignature(body, signBody(body, 'other'), secret)).toBe(false);
    expect(verifySignature(Buffer.from(body.toString() + ' '), signBody(body, secret), secret)).toBe(false);
    expect(verifySignature(body, undefined, secret)).toBe(false);
    expect(verifySignature(body, 'sha1=abc', secret)).toBe(false);
    expect(verifySignature(body, 'sha256=zz', secret)).toBe(false);
    expect(verifySignature(body, ['a', 'b'], secret)).toBe(false);
  });
  it('status ranks are forward-only with failed highest (§6.9)', () => {
    expect(STATUS_RANK.sent < STATUS_RANK.delivered && STATUS_RANK.delivered < STATUS_RANK.read).toBe(true);
    expect(STATUS_RANK.failed).toBe(9);
  });
  it('parseWebhook never throws; an unknown body comes back as one unparsed envelope (WP-02)', () => {
    expect(parseWebhook({})).toMatchObject({ messages: [], statuses: [], unparsed: [{ kind: 'envelope' }] });
  });
});
