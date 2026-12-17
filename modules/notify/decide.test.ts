/** §6.6 decide() table (pure): window open / inside the 10-min margin / closed with template / critical / not. */
import { describe, expect, it } from 'vitest';
import { decide, isWindowOpen, windowFromConversation, type DecideInput } from './decide.js';

const now = new Date('2026-12-17T12:00:00Z');
const at = (min: number) => new Date(now.getTime() + min * 60_000);
const base: DecideInput = { hasSessionPayload: true, templateName: null, critical: false, windowExpiresAt: null };

describe('decide() (§6.6)', () => {
  it.each<[string, Partial<DecideInput>, ReturnType<typeof decide>]>([
    ['window open -> session', { windowExpiresAt: at(600) }, { mode: 'session' }],
    ['window open even with a template -> session (R3)', { windowExpiresAt: at(600), templateName: 'customer_order_confirmed' }, { mode: 'session' }],
    ['inside the 10-min safety margin, critical -> defer', { windowExpiresAt: at(9), critical: true }, { mode: 'defer' }],
    ['exactly 10 min left counts as closed, template exists -> template', { windowExpiresAt: at(10), templateName: 'seller_new_order' }, { mode: 'template', templateName: 'seller_new_order' }],
    ['11 min left -> session', { windowExpiresAt: at(11) }, { mode: 'session' }],
    ['closed with template -> template', { windowExpiresAt: at(-60), templateName: 'seller_new_order' }, { mode: 'template', templateName: 'seller_new_order' }],
    ['closed, critical, no template -> defer', { windowExpiresAt: at(-60), critical: true }, { mode: 'defer' }],
    ['closed, not critical, no template -> drop', { windowExpiresAt: at(-60) }, { mode: 'drop' }],
    ['never messaged us (no window), not critical -> drop', {}, { mode: 'drop' }],
    ['template-only request with open window -> template', { hasSessionPayload: false, windowExpiresAt: at(600), templateName: 'seller_new_order' }, { mode: 'template', templateName: 'seller_new_order' }],
    ['force_template_only, open window, template -> template', { forceTemplateOnly: true, windowExpiresAt: at(600), templateName: 'x_tpl' }, { mode: 'template', templateName: 'x_tpl' }],
    ['force_template_only, no template, critical -> defer', { forceTemplateOnly: true, windowExpiresAt: at(600), critical: true }, { mode: 'defer' }],
  ])('%s', (_name, input, expected) => {
    expect(decide({ ...base, ...input }, now)).toEqual(expected);
  });

  it('isWindowOpen uses a 10-minute safety margin', () => {
    expect(isWindowOpen(at(10.01), now)).toBe(true);
    expect(isWindowOpen(at(10), now)).toBe(false);
    expect(isWindowOpen(null, now)).toBe(false);
  });

  it('windowFromConversation: window_expires_at, else last_inbound_at + 24h, else none', () => {
    expect(windowFromConversation({ window_expires_at: at(5), last_inbound_at: at(-60) })).toEqual(at(5));
    expect(windowFromConversation({ window_expires_at: null, last_inbound_at: at(-60) })).toEqual(at(-60 + 24 * 60));
    expect(windowFromConversation({ window_expires_at: null, last_inbound_at: null })).toBeNull();
    expect(windowFromConversation(undefined)).toBeNull();
  });
});
