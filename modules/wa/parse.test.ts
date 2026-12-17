/** Unit tests for webhook parsing edge cases and PIN redaction (KATALOG.md §6.4, §10.3, F28, §13.6 rule 4). */
import { describe, expect, it } from 'vitest';
import { parseWebhook } from './parse.js';
import { isPinKey, REDACTED, redactFlowResponse, redactMessage } from './redact.js';

const env = (value: unknown, field = 'messages') => ({ object: 'whatsapp_business_account', entry: [{ id: '1', changes: [{ field, value }] }] });
const meta = { display_phone_number: '2349000000001', phone_number_id: '100000000000001' };
const msg = (m: Record<string, unknown>) => env({ messaging_product: 'whatsapp', metadata: meta, messages: [{ id: 'wamid.1', timestamp: '1797501600', ...m }] });

describe('redaction (§10.3)', () => {
  it.each([
    ['pin', true],
    ['new_pin', true],
    ['pin_confirm', true],
    ['PIN', true],
    ['passcode', true],
    ['password', true],
    ['shipping_address', false],
    ['pinned', false],
    ['spinner', false],
    ['opinion', false],
  ])('isPinKey(%s) = %s', (k, want) => expect(isPinKey(k)).toBe(want));

  it('pin:* flows keep only flow_token', () => {
    expect(redactFlowResponse({ flow_token: 'pin:check:payout_change', digits: '1234', anything: { nested: 1 } })).toEqual({
      flow_token: 'pin:check:payout_change',
      digits: REDACTED,
      anything: REDACTED,
    });
  });

  it('other flows redact PIN-named keys at any depth and keep the rest', () => {
    expect(redactFlowResponse({ flow_token: 'chk:KT-4821', name: 'Tunde', extra: [{ pin: '1' }] })).toEqual({ flow_token: 'chk:KT-4821', name: 'Tunde', extra: [{ pin: REDACTED }] });
  });

  it('unparseable response_json is replaced whole; non-Flow messages are returned untouched', () => {
    const raw = { id: 'x', type: 'interactive', interactive: { type: 'nfm_reply', nfm_reply: { response_json: '{"pin":"12' } } };
    expect(redactMessage(raw)).toMatchObject({ interactive: { nfm_reply: { response_json: REDACTED } } });
    const text = { id: 'y', type: 'text', text: { body: '1234' } };
    expect(redactMessage(text)).toBe(text); // typed digits stay visible to the bot (§10.3)
    expect(redactMessage(null)).toBeNull();
  });
});

describe('parseWebhook edge cases', () => {
  it('message with neither from nor a BSUID is parked, not crashed (F28)', () => {
    const r = parseWebhook(msg({ type: 'text', text: { body: 'hi' } }));
    expect(r.messages).toHaveLength(0);
    expect(r.unparsed[0]).toMatchObject({ kind: 'message', waMessageId: 'wamid.1', reason: expect.stringMatching(/neither from/) });
  });

  it('BSUID is taken from contacts[].user_id when the message has only from', () => {
    const r = parseWebhook(
      env({ metadata: meta, contacts: [{ wa_id: '2348031234567', user_id: 'NG.abc', profile: { name: 'Tunde' } }], messages: [{ id: 'w', from: '2348031234567', timestamp: 1797501600, type: 'text', text: { body: 'x' } }] }),
    );
    expect(r.messages[0]).toMatchObject({ fromWaId: '2348031234567', fromBsuid: 'NG.abc', profileName: 'Tunde', waTimestamp: new Date(1797501600_000) });
  });

  it.each([
    ['location', { latitude: 6.5, longitude: 3.4 }, 'location', undefined],
    ['audio', { id: 'media-a', mime_type: 'audio/ogg' }, 'audio', 'media-a'],
    ['sticker', { id: 'media-s' }, 'sticker', 'media-s'],
    ['system', { body: 'changed number' }, 'unsupported', undefined],
    ['contacts', [], 'unsupported', undefined],
    ['some_future_type', {}, 'unsupported', undefined],
  ])('%s -> %s', (type, obj, want, mediaId) => {
    const r = parseWebhook(msg({ from: '2348031234567', type, [type]: obj }));
    expect(r.messages[0]?.type).toBe(want);
    expect(r.messages[0]?.media?.id).toBe(mediaId);
  });

  it('unknown interactive subtype stays unsupported rather than failing', () => {
    const r = parseWebhook(msg({ from: '2348031234567', type: 'interactive', interactive: { type: 'call_permission_reply', call_permission_reply: {} } }));
    expect(r.messages[0]).toMatchObject({ type: 'unsupported' });
  });

  it.each([
    ['text without body', { type: 'text', text: {} }],
    ['image without id', { type: 'image', image: { caption: 'x' } }],
    ['order without items', { type: 'order', order: { product_items: [] } }],
    ['order with fractional quantity', { type: 'order', order: { product_items: [{ product_retailer_id: 'AMK-P12-V1', quantity: 1.5 }] } }],
    ['nfm_reply with non-JSON response', { type: 'interactive', interactive: { type: 'nfm_reply', nfm_reply: { response_json: 'nope' } } }],
    ['bad timestamp', { type: 'text', text: { body: 'x' }, timestamp: 'yesterday' }],
  ])('%s -> parked with a reason', (_n, m) => {
    const r = parseWebhook(msg({ from: '2348031234567', ...m }));
    expect(r.messages).toHaveLength(0);
    expect(r.unparsed).toHaveLength(1);
    expect(r.unparsed[0]).toMatchObject({ kind: 'message', reason: expect.any(String) });
  });

  it('bad status is parked; good ones in the same batch still parse', () => {
    const r = parseWebhook(env({ metadata: meta, statuses: [{ id: 'w1', status: 'delivered', timestamp: '1' }, { id: 'w2', status: 'teleported', timestamp: '1' }] }));
    expect(r.statuses.map((s) => s.waMessageId)).toEqual(['w1']);
    expect(r.unparsed[0]).toMatchObject({ kind: 'status', waMessageId: 'w2' });
  });

  it('a messages change without metadata is parked as a field (and its messages are redacted)', () => {
    const r = parseWebhook(env({ messages: [{ id: 'w', type: 'interactive', interactive: { type: 'nfm_reply', nfm_reply: { response_json: '{"flow_token":"pin:set","pin":"9999"}' } } }] }));
    expect(r.unparsed[0]).toMatchObject({ kind: 'field', field: 'messages' });
    expect(JSON.stringify(r.unparsed[0])).not.toContain('9999');
  });

  it('webhook-level value.errors are parked as messages.errors', () => {
    const r = parseWebhook(env({ metadata: meta, errors: [{ code: 131000, title: 'Something went wrong' }] }));
    expect(r.unparsed[0]).toMatchObject({ kind: 'field', field: 'messages.errors', phoneNumberId: '100000000000001' });
  });

  it('never throws on garbage', () => {
    for (const b of [undefined, null, 42, 'x', [], { object: 'whatsapp_business_account' }, { object: 'whatsapp_business_account', entry: [{ changes: [{}] }] }]) {
      expect(() => parseWebhook(b)).not.toThrow();
      expect(parseWebhook(b).unparsed.length).toBe(1);
    }
  });
});
