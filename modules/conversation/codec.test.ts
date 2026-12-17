/**
 * Deep-link parser (§8.1), button-id codec (§8.4, §8.2 rule 3), commands (§8.6). Pure - no database.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { isInteractiveId } from '@katalog/notify';
import { buildId, formatDeepLink, matchGlobalCommand, matchSellerCommand, parseDeepLink, parseId, personaOf, shopOf, type ParsedId } from '@katalog/conversation';

describe('parseDeepLink - §8.1 token grammar', () => {
  it.each([
    // canonical forms (naming contract §0.9)
    ['[AMK-P12]', { shop: 'AMK', product: 'P12', loose: false }],
    ['[AMK]', { shop: 'AMK', loose: false }],
    ['[AMK-P12.7Q]', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    // the pre-fill text, in both languages (§8.1 rules)
    ['Hi! I want Ankara Gown [AMK-P12.7Q]', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    ['Hi! I wan buy Ankara Gown [AMK-P12.7Q]', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    // customers delete the greeting, add words, change case, add spaces
    ['[AMK-P12.7Q] please is it still available?', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    ['abeg [ amk - p12 . 7q ] how much last', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    ['I want this one[AMK-P12]thanks', { shop: 'AMK', product: 'P12', loose: false }],
    ['Hello\n\nI want Ankara Gown\n[AMK-P12]\n', { shop: 'AMK', product: 'P12', loose: false }],
    ['hi [mtk]', { shop: 'MTK', loose: false }],
    ['[AB12CD-P123456.ABCD]', { shop: 'AB12CD', product: 'P123456', src: 'ABCD', loose: false }],
    // first token wins
    ['[AMK-P12] or [MTK-P1]', { shop: 'AMK', product: 'P12', loose: false }],
    // full-width brackets, URL-encoded leftovers (§8.1 ⚠️ mangled captions)
    ['Hi! I want Ankara Gown ［AMK-P12］', { shop: 'AMK', product: 'P12', loose: false }],
    ['Hi%21%20I%20want%20Ankara%20Gown%20%5BAMK-P12.7Q%5D', { shop: 'AMK', product: 'P12', src: '7Q', loose: false }],
    // loose: typed by hand without brackets; also the #AMK-P12-7Q fallback form
    ['AMK P12', { shop: 'AMK', product: 'P12', loose: true }],
    ['I want Ankara Gown AMK-P12 size M', { shop: 'AMK', product: 'P12', loose: true }],
    ['#AMK-P12-7Q', { shop: 'AMK', product: 'P12', loose: true }],
    ['amk p12', { shop: 'AMK', product: 'P12', loose: true }],
  ])('%j', (text, expected) => {
    expect(parseDeepLink(text)).toEqual(expected);
  });

  it.each([
    'hi',
    'Hi! I want Ankara Gown',
    '',
    '[A-P12]', // shop code needs 2-6 chars
    '[AMKXYZQ-P12]', // too long
    '[AMK-12]',
    '[AMK-P1234567]',
    'KT 4821',
    '[KT-4821]',
    'Order KT-4821 please',
    'P12',
  ])('no token in %j', (text) => {
    expect(parseDeepLink(text)).toBeNull();
  });

  it('marks reserved codes as commands, never shops (§8.1 line 2583)', () => {
    expect(parseDeepLink('[SELL]')).toEqual({ shop: 'SELL', loose: false, reserved: 'SELL' });
    expect(parseDeepLink('I want to sell [sell]')?.reserved).toBe('SELL');
    expect(parseDeepLink('[HELP]')?.reserved).toBe('HELP');
    expect(parseDeepLink('[MENU]')?.reserved).toBe('MENU');
    expect(parseDeepLink('[STOP]')?.reserved).toBe('STOP');
    expect(parseDeepLink('[KT]')?.reserved).toBe('KT');
  });

  it('Model B: a product-only token names a product of the implied shop (§8.1 line 2621)', () => {
    expect(parseDeepLink('Hi! I want Ankara Gown [P12.7Q]', { shopImplied: true })).toEqual({ product: 'P12', src: '7Q', loose: false });
    expect(parseDeepLink('[P12]', { shopImplied: true })).toEqual({ product: 'P12', loose: false });
    // without the Model B hint `[P12]` is read as a shop code (GATE: IDEA-WP-04-3)
    expect(parseDeepLink('[P12]')).toEqual({ shop: 'P12', loose: false });
  });

  it('round-trips formatDeepLink for any valid token (property)', () => {
    const shop = fc.stringMatching(/^[A-Z][A-Z0-9]{1,5}$/).filter((s) => !['SELL', 'HELP', 'KT', 'MENU', 'STOP'].includes(s));
    const product = fc.option(fc.stringMatching(/^P[0-9]{1,6}$/), { nil: undefined });
    const src = fc.option(fc.stringMatching(/^[A-Z0-9]{2,4}$/), { nil: undefined });
    const noise = fc.stringMatching(/^[a-z !,.?]{0,20}$/);
    fc.assert(
      fc.property(shop, product, src, noise, noise, (s, p, q, before, after) => {
        const tok = formatDeepLink({ shop: s, product: p, src: q });
        const parsed = parseDeepLink(`${before}${tok}${after}`);
        expect(parsed).toEqual({ shop: s, ...(p ? { product: p } : {}), ...(q ? { src: q } : {}), loose: false });
      }),
      { numRuns: 500 },
    );
  });
});

// ------------------------------------------------------------------------------------------------ ids

describe('button-id codec - §8.4 grammar', () => {
  const examples: Array<[string, Partial<ParsedId>, 'customer' | 'seller' | 'any']> = [
    // every example in the §8.4 table and §8.5 catalogue
    ['prd:view:AMK-P12', { domain: 'prd', action: 'view', ref: { shop: 'AMK', product: 'P12' } }, 'customer'],
    ['var:AMK-P12:V2', { domain: 'var', action: 'pick', variant: 'V2' }, 'customer'],
    ['var:list:AMK-P12', { domain: 'var', action: 'list' }, 'customer'],
    ['qty:AMK-P12:V2:1', { domain: 'qty', action: 'set', qty: 1 }, 'customer'],
    ['qty:AMK-P12:V2:more', { domain: 'qty', action: 'more' }, 'customer'],
    ['cart:checkout:AMK', { domain: 'cart', action: 'checkout', shop: 'AMK' }, 'customer'],
    ['cart:more:AMK', { domain: 'cart', action: 'more' }, 'customer'],
    ['cart:edit:AMK', { domain: 'cart', action: 'edit' }, 'customer'],
    ['cart:rm:AMK-P12:V2', { domain: 'cart', action: 'rm', variant: 'V2' }, 'customer'],
    ['shop:browse:AMK', { domain: 'shop', action: 'browse', shop: 'AMK' }, 'customer'],
    ['shop:page:AMK:2', { domain: 'shop', action: 'page', page: 2 }, 'customer'],
    ['rate:KT-4821:3', { domain: 'rate', score: 3 }, 'customer'],
    ['pay:paid:KT-4821', { domain: 'pay', action: 'paid', order: 'KT-4821' }, 'customer'],
    ['pay:extend:KT-4821', { domain: 'pay', action: 'extend' }, 'customer'],
    ['pay:resend:KT-4821', { domain: 'pay', action: 'resend' }, 'customer'],
    ['ord:confirm:KT-4821', { domain: 'ord', action: 'confirm' }, 'seller'],
    ['ord:decline:KT-4821', { domain: 'ord', action: 'decline' }, 'seller'],
    ['ord:more:KT-4821', { domain: 'ord', action: 'more' }, 'seller'],
    ['ord:dispatch:KT-4821', { domain: 'ord', action: 'dispatch' }, 'seller'],
    ['ord:deliver:KT-4821', { domain: 'ord', action: 'deliver' }, 'seller'],
    ['ord:fee:KT-4821', { domain: 'ord', action: 'fee' }, 'seller'],
    ['ord:cancel:KT-4821', { domain: 'ord', action: 'cancel' }, 'customer'],
    ['ord:received:KT-4821', { domain: 'ord', action: 'received' }, 'customer'],
    ['ord:issue:KT-4821', { domain: 'ord', action: 'issue' }, 'customer'],
    ['ord:view:KT-4821', { domain: 'ord', action: 'view' }, 'any'],
    ['dec:KT-4821:oos', { domain: 'dec', reason: 'oos' }, 'seller'],
    ['dec:KT-4821:area', { domain: 'dec', reason: 'area' }, 'seller'],
    ['prod:save:d01JF7', { domain: 'prod', action: 'save', draft: 'd01JF7' }, 'seller'],
    ['prod:edit:d01JF7', { domain: 'prod', action: 'edit' }, 'seller'],
    ['prod:cancel:d01JF7', { domain: 'prod', action: 'cancel' }, 'seller'],
    ['prod:add', { domain: 'prod', action: 'add' }, 'seller'],
    ['pe:price:AMK-P12', { domain: 'pe', action: 'price' }, 'seller'],
    ['pe:stock:AMK-P12', { domain: 'pe', action: 'stock' }, 'seller'],
    ['pe:photo:AMK-P12', { domain: 'pe', action: 'photo' }, 'seller'],
    ['pe:del:AMK-P12', { domain: 'pe', action: 'del' }, 'seller'],
    ['pe:menu:AMK-P12', { domain: 'pe', action: 'menu' }, 'seller'],
    ['sp:make:AMK-P12', { domain: 'sp', action: 'make', shop: 'AMK', product: 'P12' }, 'seller'],
    ['sp:make:AMK', { domain: 'sp', action: 'make', shop: 'AMK' }, 'seller'],
    ['sel:products', { domain: 'sel', action: 'products' }, 'seller'],
    ['sel:orders', { domain: 'sel', action: 'orders' }, 'seller'],
    ['sel:mode:customer', { domain: 'sel', action: 'mode', mode: 'customer' }, 'seller'],
    ['sel:mode:seller', { domain: 'sel', action: 'mode', mode: 'seller' }, 'seller'],
    ['onb:name:ok', { domain: 'onb', action: 'name', choice: 'ok' }, 'seller'],
    ['onb:name:edit', { domain: 'onb', action: 'name', choice: 'edit' }, 'seller'],
    ['onb:start', { domain: 'onb', action: 'start' }, 'seller'],
    ['cmd:undo:01JF7ABC', { domain: 'cmd', action: 'undo', auditId: '01JF7ABC' }, 'seller'],
    ['nav:menu', { domain: 'nav', action: 'menu' }, 'any'],
    ['nav:help', { domain: 'nav', action: 'help' }, 'any'],
    ['nav:human', { domain: 'nav', action: 'human' }, 'any'],
    ['nav:cancel', { domain: 'nav', action: 'cancel' }, 'any'],
    ['nav:orders', { domain: 'nav', action: 'orders' }, 'any'],
    ['nav:lang:pcm', { domain: 'nav', action: 'lang', lang: 'pcm' }, 'any'],
  ];

  it.each(examples)('%s parses, fixes persona %s (§8.2 rule 3) and passes notify validation', (raw, shape, persona) => {
    const r = parseId(raw);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.id).toMatchObject(shape);
    expect(personaOf(r.id)).toBe(persona);
    expect(isInteractiveId(raw)).toBe(true);
  });

  it('builders produce exactly the catalogue ids', () => {
    expect(buildId.prdView('AMK', 'P12')).toBe('prd:view:AMK-P12');
    expect(buildId.varPick('AMK', 'P12', 'V2')).toBe('var:AMK-P12:V2');
    expect(buildId.varList('AMK', 'P12')).toBe('var:list:AMK-P12');
    expect(buildId.qty('AMK', 'P12', 'V2', 1)).toBe('qty:AMK-P12:V2:1');
    expect(buildId.qty('AMK', 'P12', 'V2', 'more')).toBe('qty:AMK-P12:V2:more');
    expect(buildId.cart('checkout', 'AMK')).toBe('cart:checkout:AMK');
    expect(buildId.cartRm('AMK', 'P12', 'V2')).toBe('cart:rm:AMK-P12:V2');
    expect(buildId.shopBrowse('AMK')).toBe('shop:browse:AMK');
    expect(buildId.shopPage('AMK', 2)).toBe('shop:page:AMK:2');
    expect(buildId.rate('KT-4821', 3)).toBe('rate:KT-4821:3');
    expect(buildId.pay('paid', 'KT-4821')).toBe('pay:paid:KT-4821');
    expect(buildId.ord('confirm', 'KT-4821')).toBe('ord:confirm:KT-4821');
    expect(buildId.dec('KT-4821', 'oos')).toBe('dec:KT-4821:oos');
    expect(buildId.prod('save', 'd01JF7')).toBe('prod:save:d01JF7');
    expect(buildId.prodAdd()).toBe('prod:add');
    expect(buildId.pe('price', 'AMK', 'P12')).toBe('pe:price:AMK-P12');
    expect(buildId.sp('AMK', 'P12')).toBe('sp:make:AMK-P12');
    expect(buildId.sp('AMK')).toBe('sp:make:AMK');
    expect(buildId.selMode('customer')).toBe('sel:mode:customer');
    expect(buildId.onbName('ok')).toBe('onb:name:ok');
    expect(buildId.cmdUndo('01JF7ABC')).toBe('cmd:undo:01JF7ABC');
    expect(buildId.nav('menu')).toBe('nav:menu');
    expect(buildId.navLang('pcm')).toBe('nav:lang:pcm');
  });

  it('builders refuse values that would break the grammar', () => {
    expect(() => buildId.prdView('amk', 'P12')).toThrow();
    expect(() => buildId.prdView('AMK', '12')).toThrow();
    expect(() => buildId.qty('AMK', 'P12', 'V2', 0)).toThrow();
    expect(() => buildId.qty('AMK', 'P12', 'V2', 100)).toThrow();
    expect(() => buildId.qty('AMK', 'P12', 'V2', 1.5)).toThrow();
    expect(() => buildId.pay('paid', 'KT-12')).toThrow();
    expect(() => buildId.shopPage('AMK', 0)).toThrow();
    expect(() => buildId.prod('save', 'x'.repeat(41))).toThrow();
  });

  it('ignores unknown trailing args (forward compatible, §8.4)', () => {
    expect(parseId('pay:paid:KT-4821:v2')).toMatchObject({ ok: true, id: { domain: 'pay', action: 'paid', order: 'KT-4821' } });
    expect(parseId('nav:menu:extra')).toMatchObject({ ok: true, id: { domain: 'nav', action: 'menu' } });
    expect(parseId('qty:AMK-P12:V2:2:x')).toMatchObject({ ok: true, id: { qty: 2 } });
  });

  it.each([
    '',
    'nav',
    'nav:',
    'menu',
    'foo:bar:baz',
    'NAV:menu', // case-sensitive
    'prd:view:amk-p12',
    'prd:view:AMK',
    'prd:open:AMK-P12',
    'var:AMK-P12',
    'var:AMK-P12:2',
    'qty:AMK-P12:V2:0',
    'qty:AMK-P12:V2:100',
    'qty:AMK-P12:V2:two',
    'cart:checkout:',
    'cart:pay:AMK',
    'shop:page:AMK:0',
    'shop:page:AMK:x',
    'rate:KT-4821:5',
    'pay:paid:KT-12',
    'pay:steal:KT-4821',
    'ord:confirm:4821',
    'ord:nuke:KT-4821',
    'dec:KT-4821:',
    'prod:save:',
    'pe:hack:AMK-P12',
    'sp:make:',
    'sel:mode:admin',
    'sel:delete',
    'onb:name:maybe',
    'cmd:undo:',
    'nav:lang:PIDGIN',
    'nav:launch',
    `nav:menu:${'x'.repeat(60)}`, // > 64
    'nav:mënu', // not ASCII
    'nav:menu x',
  ])('rejects malformed %j', (raw) => {
    expect(parseId(raw).ok).toBe(false);
  });

  it('never throws on arbitrary input (property)', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.stringMatching(/^[a-z]{2,5}:[A-Za-z0-9:.-]{0,30}$/)), (s) => {
        expect(() => parseId(s)).not.toThrow();
      }),
      { numRuns: 2000 },
    );
    expect(parseId(undefined).ok).toBe(false);
    expect(parseId(42).ok).toBe(false);
  });

  it('build -> parse round-trips for generated refs (property)', () => {
    const shop = fc.stringMatching(/^[A-Z][A-Z0-9]{1,5}$/);
    const product = fc.stringMatching(/^P[0-9]{1,6}$/);
    const variant = fc.stringMatching(/^V[0-9]{1,3}$/);
    const order = fc.stringMatching(/^KT-[1-9][0-9]{3,8}$/);
    fc.assert(
      fc.property(shop, product, variant, fc.integer({ min: 1, max: 99 }), order, fc.integer({ min: 1, max: 999 }), (s, p, v, q, o, page) => {
        const cases: Array<[string, Partial<ParsedId>]> = [
          [buildId.prdView(s, p), { domain: 'prd', ref: { shop: s, product: p } }],
          [buildId.varPick(s, p, v), { domain: 'var', ref: { shop: s, product: p }, variant: v }],
          [buildId.qty(s, p, v, q), { domain: 'qty', qty: q, variant: v }],
          [buildId.cartRm(s, p, v), { domain: 'cart', action: 'rm', variant: v }],
          [buildId.shopPage(s, page), { domain: 'shop', page }],
          [buildId.ord('confirm', o), { domain: 'ord', order: o }],
          [buildId.pay('resend', o), { domain: 'pay', order: o }],
          [buildId.dec(o, 'other'), { domain: 'dec', order: o, reason: 'other' }],
          [buildId.pe('stock', s, p), { domain: 'pe', ref: { shop: s, product: p } }],
        ];
        for (const [raw, shape] of cases) {
          expect(raw.length).toBeLessThanOrEqual(64);
          const r = parseId(raw);
          expect(r.ok).toBe(true);
          if (r.ok) expect(r.id).toMatchObject(shape);
        }
      }),
      { numRuns: 300 },
    );
  });

  it('shopOf names the shop an id points at (for authorisation)', () => {
    const p = (s: string) => {
      const r = parseId(s);
      if (!r.ok) throw new Error(s);
      return r.id;
    };
    expect(shopOf(p('pe:price:AMK-P12'))).toBe('AMK');
    expect(shopOf(p('sp:make:MTK'))).toBe('MTK');
    expect(shopOf(p('cart:checkout:AMK'))).toBe('AMK');
    expect(shopOf(p('ord:confirm:KT-4821'))).toBeNull();
    expect(shopOf(p('nav:menu'))).toBeNull();
  });
});

// ------------------------------------------------------------------------------------------- commands

describe('commands - §8.6', () => {
  it.each([
    ['menu', 'menu'],
    ['Menu', 'menu'],
    ['MENU!', 'menu'],
    ['  home ', 'menu'],
    ['Wetin I fit do?', 'menu'],
    ['start', 'menu'],
    ['help', 'help'],
    ['How e dey work', 'help'],
    ['?', 'help'],
    ['cancel', 'cancel'],
    ['Comot', 'cancel'],
    ['back', 'cancel'],
    ['STOP', 'stop'],
    ['unsubscribe', 'stop'],
    ['talk to seller', 'human'],
    ['I wan talk to person', 'human'],
    ['my orders', 'my_orders'],
    ['My order', 'my_orders'],
    ['pidgin', 'language'],
    ['start shop', 'start_shop'],
    ['I want to sell on Katalog', 'start_shop'],
  ])('%j -> %s', (text, cmd) => {
    expect(matchGlobalCommand(text)).toBe(cmd);
  });

  it.each(['hi', 'hello', 'menu please and thank you', 'I want Ankara Gown [AMK-P12]', '', 'cancel my order KT-4821'])('%j is not a global command', (text) => {
    expect(matchGlobalCommand(text)).toBeNull();
  });

  it.each([
    ['change price P12 to 14000', 'price'],
    ['price P12 14k', 'price'],
    ['out of stock P12 M', 'out_of_stock'],
    ['P12 don finish', 'out_of_stock'],
    ['restock P12 M 5', 'restock'],
    ['add stock P12 5', 'restock'],
    ['my products', 'phrase'],
    ['orders today', 'phrase'],
    ['status P12', 'other'],
    ['edit P12', 'other'],
  ])('seller command %j -> %s', (text, kind) => {
    expect(matchSellerCommand(text)).toBe(kind);
  });

  it('plain chat is not a seller command', () => {
    expect(matchSellerCommand('hi')).toBeNull();
    expect(matchSellerCommand('I want Ankara Gown [AMK-P12]')).toBeNull();
  });
});
