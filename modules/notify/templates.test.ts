/** templates/*.yaml (§8.7) - every template in the spec table exists, follows the §8.7 rules, and builds. */
import { describe, expect, it } from 'vitest';
import { bodyParamCount, defaultTemplateRegistry, loadTemplateDefs, templateRuleProblems } from './templates.js';
import { OutboundValidationError } from './validate.js';

/** §8.7 table, lines 2874-2888. */
const SPEC_TEMPLATES: Record<string, string> = {
  seller_new_order: 'UTILITY',
  seller_order_expiring: 'UTILITY',
  seller_order_paid: 'UTILITY',
  seller_daily_summary: 'UTILITY',
  customer_order_confirmed: 'UTILITY',
  customer_payment_received: 'UTILITY',
  customer_partial_payment: 'UTILITY',
  customer_order_declined: 'UTILITY',
  customer_order_expired: 'UTILITY',
  customer_order_dispatched: 'UTILITY',
  customer_order_delivered: 'UTILITY',
  seller_login_code: 'AUTHENTICATION',
  customer_back_in_stock: 'MARKETING',
};

/**
 * Templates allowed to break a §8.7 rule. D-31 C2 rewrote the four variable-first bodies, so this is empty and
 * must stay empty. (The two bodies ending `{{4}}.` pass the rule as written; their fallback wording is ⚠️ Verify.)
 */
const KNOWN_RULE_EXCEPTIONS: readonly string[] = [];

/** D-31 C2: the four bodies that used to start with `{{1}}`, exactly as approved. */
const D31_BODIES: Record<string, string> = {
  customer_order_confirmed:
    'Order update: {{1}} confirmed your order {{2}}. Pay ₦{{3}} by bank transfer to {{4}}, account {{5}} ({{6}}). This account is only for this order and expires at {{7}}. Payment is confirmed automatically.',
  customer_order_declined: 'Order update: {{1}} could not fulfil your order {{2}}. Reason: {{3}}. You were not charged.',
  customer_order_delivered: 'Order update: {{1}} marked your order {{2}} as delivered. Did you receive it?',
  customer_back_in_stock: 'Good news: {{1}} is back in stock at {{2}} 🎉',
};

describe('templates/*.yaml (§8.7)', () => {
  const defs = loadTemplateDefs();

  it('contains exactly the §8.7 table with the requested categories', () => {
    expect(Object.fromEntries(defs.map((d) => [d.name, d.category]))).toEqual(SPEC_TEMPLATES);
  });

  it('every template passes the §8.7 rules (no promo words in UTILITY, no variable at the start/end)', () => {
    const failing = defs.filter((d) => templateRuleProblems(d).length > 0).map((d) => d.name);
    expect(KNOWN_RULE_EXCEPTIONS).toEqual([]);
    expect(failing).toEqual([]);
  });

  it('D-31 C2 bodies are exactly the approved wording', () => {
    for (const [name, body] of Object.entries(D31_BODIES)) expect(defs.find((d) => d.name === name)?.body, name).toBe(body);
  });

  it('the rule checker catches promotional words and trailing variables', () => {
    const base = defs.find((d) => d.name === 'customer_order_dispatched')!;
    expect(templateRuleProblems({ ...base, body: 'Your order {{1}} shipped. Big sale on now!' })).toContain('UTILITY body contains promotional "sale" (F8)');
    expect(templateRuleProblems({ ...base, body: 'Your order is {{1}}' })).toContain('body ends with a variable (§8.7)');
  });

  it('maps window-closed intents to templates (§8.5 "Template?" column)', () => {
    const r = defaultTemplateRegistry();
    expect(r.forIntent('order_card')?.name).toBe('seller_new_order');
    expect(r.forIntent('payment_details')?.name).toBe('customer_order_confirmed');
    expect(r.forIntent('payment_received')?.name).toBe('customer_payment_received');
    expect(r.forIntent('expired_payment')?.name).toBe('customer_order_expired');
    expect(r.forIntent('paid')?.name).toBe('seller_order_paid');
    expect(r.forIntent('low_stock')).toBeUndefined(); // "dropped if window closed"
  });

  it('build(): components with image header, body params and §8.4 quick-reply payloads', () => {
    const ref = defaultTemplateRegistry().build('seller_new_order', {
      headerImage: { link: 'https://cdn.example.test/cards/KT-4821.jpg' },
      body: ['KT-4821', '3', '37,500', 'Tunde', 'Yaba', '2 hours'],
      buttonPayloads: ['ord:confirm:KT-4821', 'ord:decline:KT-4821', 'ord:more:KT-4821'],
    });
    expect(ref.name).toBe('seller_new_order');
    expect(ref.components).toEqual([
      { type: 'header', parameters: [{ type: 'image', image: { link: 'https://cdn.example.test/cards/KT-4821.jpg' } }] },
      { type: 'body', parameters: ['KT-4821', '3', '37,500', 'Tunde', 'Yaba', '2 hours'].map((text) => ({ type: 'text', text })) },
      { type: 'button', sub_type: 'quick_reply', index: '0', parameters: [{ type: 'payload', payload: 'ord:confirm:KT-4821' }] },
      { type: 'button', sub_type: 'quick_reply', index: '1', parameters: [{ type: 'payload', payload: 'ord:decline:KT-4821' }] },
      { type: 'button', sub_type: 'quick_reply', index: '2', parameters: [{ type: 'payload', payload: 'ord:more:KT-4821' }] },
    ]);
  });

  it('build() refuses wrong parameter counts, bad payloads, newlines and a missing header', () => {
    const r = defaultTemplateRegistry();
    expect(() => r.build('customer_order_dispatched', { body: ['KT-4821'] })).toThrow(OutboundValidationError);
    expect(() => r.build('customer_order_dispatched', { body: ['KT-4821', 'Amaka\nStyles'] })).toThrow(/newlines/);
    expect(() => r.build('customer_order_declined', { body: ['A', 'B', 'C'], buttonPayloads: ['see other'] })).toThrow(/grammar/);
    expect(() => r.build('seller_new_order', { body: ['1', '2', '3', '4', '5', '6'], buttonPayloads: ['ord:confirm:X', 'ord:decline:X', 'ord:more:X'] })).toThrow(/image header/);
    expect(() => r.build('nope', { body: [] })).toThrow(/unknown template/);
  });

  it('bodyParamCount requires {{1}}..{{n}} without gaps', () => {
    expect(bodyParamCount('a {{1}} b {{2}}')).toBe(2);
    expect(bodyParamCount('a {{1}} b {{3}}')).toBe(-1);
    expect(bodyParamCount('none')).toBe(0);
  });
});
