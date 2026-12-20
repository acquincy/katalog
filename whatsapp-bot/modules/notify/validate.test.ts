/** WhatsApp limits (F9-F11, F33) and the §8.4 button/Flow ID grammar. */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { isFlowToken, isInteractiveId, OutboundValidationError, payloadProblems, validateRequest } from './validate.js';
import type { OutboundRequest } from './contract.js';

describe('§8.4 ID grammar', () => {
  it.each([
    'prd:view:AMK-P12',
    'var:AMK-P12:V2',
    'var:list:AMK-P12',
    'qty:AMK-P12:V2:1',
    'qty:AMK-P12:V2:more',
    'cart:checkout:AMK',
    'cart:rm:AMK-P12:V2',
    'shop:page:AMK:2',
    'rate:KT-4821:3',
    'pay:paid:KT-4821',
    'pay:extend:KT-4821',
    'ord:confirm:KT-4821',
    'dec:KT-4821:oos',
    'prod:save:d01JF7',
    'pe:price:AMK-P12',
    'sp:make:AMK',
    'sel:products',
    'onb:name:ok',
    'cmd:undo:01939b8e-1f2a-7c3d-8e4f-5a6b7c8d9e0f',
    'nav:menu',
    'nav:lang:pcm',
  ])('accepts %s', (id) => expect(isInteractiveId(id)).toBe(true));

  it.each([
    ['unknown prefix', 'foo:bar:baz'],
    ['no segments', 'nav'],
    ['empty segment', 'ord::KT-4821'],
    ['spaces', 'ord:confirm:KT 4821'],
    ['non-ASCII', 'nav:menü'],
    ['too many segments', 'qty:AMK-P12:V2:1:x:y'],
    ['over 64 chars', `ord:confirm:${'X'.repeat(60)}`],
    ['case-sensitive prefix', 'ORD:confirm:KT-4821'],
  ])('rejects %s', (_why, id) => expect(isInteractiveId(id)).toBe(false));

  it('flow tokens use chk:/pin:', () => {
    expect(isFlowToken('chk:KT-4821')).toBe(true);
    expect(isFlowToken('pin:set')).toBe(true);
    expect(isFlowToken('pin:check:change_bank')).toBe(true);
    expect(isFlowToken('ord:confirm:KT-4821')).toBe(false);
  });

  it('property: any id built from the grammar with <= 64 chars is accepted', () => {
    const seg = fc.stringMatching(/^[A-Za-z0-9._-]{1,12}$/);
    fc.assert(
      fc.property(fc.constantFrom('prd', 'var', 'qty', 'cart', 'ord', 'nav', 'pe'), fc.array(seg, { minLength: 1, maxLength: 4 }), (p, segs) => {
        const id = [p, ...segs].join(':');
        expect(isInteractiveId(id)).toBe(id.length <= 64);
      }),
    );
  });
});

describe('payload limits', () => {
  const okButtons = { kind: 'buttons' as const, body: 'Pick one', buttons: [{ id: 'nav:menu', title: 'Menu' }] };

  it('accepts a valid image-header button message', () => {
    expect(payloadProblems({ ...okButtons, header: { type: 'image', imageKey: 'shops/amk/p12.jpg' }, footer: 'Katalog' })).toEqual([]);
  });

  it('buttons: max 3, titles <= 20, unique, ids in grammar', () => {
    const four = [1, 2, 3, 4].map((i) => ({ id: `nav:b${i}`, title: `B${i}` }));
    expect(payloadProblems({ ...okButtons, buttons: four }).join()).toMatch(/4 given/);
    expect(payloadProblems({ ...okButtons, buttons: [{ id: 'nav:x', title: 'A title of 21 chars!!' }] }).join()).toMatch(/max 20/);
    expect(payloadProblems({ ...okButtons, buttons: [{ id: 'nav:x', title: 'Same' }, { id: 'nav:y', title: 'Same' }] }).join()).toMatch(/unique/);
    expect(payloadProblems({ ...okButtons, buttons: [{ id: 'bad id', title: 'X' }] }).join()).toMatch(/grammar/);
  });

  it('body <= 1024 with buttons, <= 4096 with lists; footer <= 60; header <= 60', () => {
    expect(payloadProblems({ ...okButtons, body: 'x'.repeat(1025) }).join()).toMatch(/1025 chars \(max 1024\)/);
    expect(payloadProblems({ ...okButtons, footer: 'f'.repeat(61) }).join()).toMatch(/footer/);
    expect(payloadProblems({ ...okButtons, header: { type: 'text', text: 'h'.repeat(61) } }).join()).toMatch(/header/);
    const list = { kind: 'list' as const, body: 'x'.repeat(4096), buttonText: 'Choose', sections: [{ rows: [{ id: 'prd:view:AMK-P1', title: 'Gown' }] }] };
    expect(payloadProblems(list)).toEqual([]);
    expect(payloadProblems({ ...list, body: 'x'.repeat(4097) }).join()).toMatch(/max 4096/);
  });

  it('lists: <= 10 rows in total, row title <= 24, description <= 72, button <= 20', () => {
    const rows = Array.from({ length: 11 }, (_, i) => ({ id: `prd:view:AMK-P${i + 1}`, title: `Item ${i + 1}` }));
    const list = { kind: 'list' as const, body: 'b', buttonText: 'Choose', sections: [{ rows }] };
    expect(payloadProblems(list).join()).toMatch(/11 given/);
    expect(payloadProblems({ ...list, sections: [{ rows: [{ id: 'prd:view:AMK-P1', title: 'x'.repeat(25) }] }] }).join()).toMatch(/max 24/);
    expect(payloadProblems({ ...list, sections: [{ rows: [{ id: 'prd:view:AMK-P1', title: 'ok', description: 'd'.repeat(73) }] }] }).join()).toMatch(/max 72/);
    expect(payloadProblems({ ...list, buttonText: 'b'.repeat(21), sections: [{ rows: rows.slice(0, 1) }] }).join()).toMatch(/list button/);
  });

  it('CTA URL: label <= 20 and https; Flow: CTA <= 20 and chk:/pin: token', () => {
    expect(payloadProblems({ kind: 'cta_url', body: 'b', buttonText: 'See all items', url: 'https://katalog.ng/amaka-styles' })).toEqual([]);
    expect(payloadProblems({ kind: 'cta_url', body: 'b', buttonText: 'See all items', url: 'ftp://x' }).join()).toMatch(/https/);
    expect(payloadProblems({ kind: 'flow', body: 'b', cta: 'Fill delivery details', flowId: '123', flowToken: 'chk:KT-4821' }).join()).toMatch(/flow CTA is 21/);
    expect(payloadProblems({ kind: 'flow', body: 'b', cta: 'Add delivery details', flowId: '123', flowToken: 'nope' }).join()).toMatch(/flow token/);
  });

  it('validateRequest: recipient E.164 without plus or BSUID, kind matches, intent has no ":"', () => {
    const req: OutboundRequest = { to: { waId: '2348031234567' }, kind: 'buttons', intent: 'menu', payload: okButtons, idempotencyKey: 'k1' };
    expect(() => validateRequest(req)).not.toThrow();
    expect(() => validateRequest({ ...req, to: { waId: '+2348031234567' } })).toThrow(OutboundValidationError);
    expect(() => validateRequest({ ...req, to: {} })).toThrow(/wa_id or a BSUID/);
    expect(() => validateRequest({ ...req, to: { bsuid: 'NG.abc123' } })).not.toThrow();
    expect(() => validateRequest({ ...req, kind: 'text' })).toThrow(/does not match/);
    expect(() => validateRequest({ ...req, intent: 'a:b' })).toThrow(/intent/);
  });
});
