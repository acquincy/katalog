/**
 * State machines (§7.4) and the pure router (§8.2, §8.6, §8.9) - unit tests without a database (§13.6 rule 7).
 */
import { describe, expect, it } from 'vitest';
import { kobo, type CustomerState, type SellerState } from '@katalog/platform';
import { validateRequest, type OutboundPayload } from '@katalog/notify';
import type { NormalizedInboundMessage } from '@katalog/wa';
import type { ProductSummary, ShopSummary } from '@katalog/catalog';
import {
  applyIdleTimeout,
  classify,
  CUSTOMER_STATES,
  CUSTOMER_TRANSITIONS,
  customerTransition,
  route,
  SELLER_STATES,
  SELLER_TRANSITIONS,
  sellerTransition,
  type ConvoState,
  type CustomerEvent,
  type Effect,
  type RouteContext,
  type SellerEvent,
} from '@katalog/conversation';

// ------------------------------------------------------------------------------------- state machines

const CUSTOMER_EVENTS: CustomerEvent[] = [
  'open_product',
  'deep_link',
  'choose_size',
  'pick_variant',
  'set_qty',
  'add_more_product',
  'checkout',
  'flow_submitted',
  'flow_abandoned',
  'order_confirmed',
  'order_closed',
  'cancel',
  'idle_timeout',
];
const SELLER_EVENTS: SellerEvent[] = ['start_onboarding', 'name_accepted', 'pin_set', 'add_product', 'caption_parsed', 'product_saved', 'edit', 'field_updated', 'edit_product', 'done', 'cancel'];

describe('customer state machine - §7.4 (lines 2327-2346)', () => {
  it.each([
    ['IDLE', 'open_product', 'VIEWING_PRODUCT'],
    ['VIEWING_PRODUCT', 'choose_size', 'CHOOSING_VARIANT'],
    ['VIEWING_PRODUCT', 'pick_variant', 'CHOOSING_QTY'],
    ['CHOOSING_VARIANT', 'pick_variant', 'CHOOSING_QTY'],
    ['CHOOSING_QTY', 'set_qty', 'CART'],
    ['CART', 'add_more_product', 'VIEWING_PRODUCT'],
    ['CART', 'checkout', 'CHECKOUT_FORM'],
    ['CHECKOUT_FORM', 'flow_submitted', 'AWAITING_CONFIRMATION'],
    ['CHECKOUT_FORM', 'flow_abandoned', 'CART'],
    ['AWAITING_CONFIRMATION', 'order_confirmed', 'AWAITING_PAYMENT'],
    ['AWAITING_CONFIRMATION', 'order_closed', 'IDLE'],
    ['AWAITING_PAYMENT', 'order_closed', 'IDLE'],
    ['VIEWING_PRODUCT', 'idle_timeout', 'IDLE'],
    ['CHOOSING_VARIANT', 'idle_timeout', 'IDLE'],
    ['CHOOSING_QTY', 'idle_timeout', 'IDLE'],
    ['CART', 'cancel', 'IDLE'],
    ['AWAITING_PAYMENT', 'deep_link', 'VIEWING_PRODUCT'], // non-blocking (line 2359)
    ['AWAITING_CONFIRMATION', 'open_product', 'VIEWING_PRODUCT'],
  ] as Array<[CustomerState, CustomerEvent, CustomerState]>)('%s --%s--> %s', (from, ev, to) => {
    expect(customerTransition(from, ev)).toEqual({ rejected: false, state: to });
  });

  it('rejects every (state, event) pair the table does not list', () => {
    let rejected = 0;
    for (const s of CUSTOMER_STATES) {
      for (const e of CUSTOMER_EVENTS) {
        const listed = CUSTOMER_TRANSITIONS.some(([from, ev]) => ev === e && (from === s || from === '*'));
        const r = customerTransition(s, e);
        expect(r.rejected).toBe(!listed);
        if (r.rejected) rejected++;
      }
    }
    expect(rejected).toBeGreaterThan(60); // the machine is mostly "no" (104 pairs)
    expect(customerTransition('IDLE', 'checkout')).toEqual({ rejected: true, state: 'IDLE', event: 'checkout' });
    expect(customerTransition('CART', 'idle_timeout').rejected).toBe(true); // cart kept 48h, not 30 min
    expect(customerTransition('AWAITING_PAYMENT', 'idle_timeout').rejected).toBe(true);
  });

  it('uses exactly the naming-contract state names (§0.9)', () => {
    expect(CUSTOMER_STATES).toEqual(['IDLE', 'VIEWING_PRODUCT', 'CHOOSING_VARIANT', 'CHOOSING_QTY', 'CART', 'CHECKOUT_FORM', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT']);
    expect(SELLER_STATES).toEqual(['ONBOARDING_NAME', 'ONBOARDING_PIN', 'IDLE', 'ADDING_PRODUCT', 'CONFIRMING_PRODUCT', 'EDITING_PRODUCT']);
  });
});

describe('seller state machine - §7.4 (lines 2363-2375)', () => {
  it.each([
    [null, 'start_onboarding', 'ONBOARDING_NAME'],
    ['ONBOARDING_NAME', 'name_accepted', 'ONBOARDING_PIN'],
    ['ONBOARDING_PIN', 'pin_set', 'IDLE'],
    ['IDLE', 'add_product', 'ADDING_PRODUCT'],
    ['ADDING_PRODUCT', 'caption_parsed', 'CONFIRMING_PRODUCT'],
    ['CONFIRMING_PRODUCT', 'product_saved', 'IDLE'],
    ['CONFIRMING_PRODUCT', 'cancel', 'IDLE'],
    ['CONFIRMING_PRODUCT', 'edit', 'EDITING_PRODUCT'],
    ['EDITING_PRODUCT', 'field_updated', 'CONFIRMING_PRODUCT'],
    ['IDLE', 'edit_product', 'EDITING_PRODUCT'],
    ['EDITING_PRODUCT', 'done', 'IDLE'],
    ['EDITING_PRODUCT', 'cancel', 'IDLE'],
    ['ONBOARDING_NAME', 'cancel', null],
  ] as Array<[SellerState | null, SellerEvent, SellerState | null]>)('%s --%s--> %s', (from, ev, to) => {
    expect(sellerTransition(from, ev)).toEqual({ rejected: false, state: to });
  });

  it('rejects every unlisted pair', () => {
    for (const s of [null, ...SELLER_STATES]) {
      for (const e of SELLER_EVENTS) {
        const listed = SELLER_TRANSITIONS.some(([from, ev]) => ev === e && from === s);
        expect(sellerTransition(s, e).rejected).toBe(!listed);
      }
    }
    expect(sellerTransition('IDLE', 'pin_set').rejected).toBe(true);
    expect(sellerTransition('ONBOARDING_NAME', 'add_product').rejected).toBe(true);
  });
});

// ------------------------------------------------------------------------------------------- router

const NOW = new Date('2026-12-17T10:00:00Z');
const AMK: ShopSummary = { id: 'shop-amk', shortCode: 'AMK', slug: 'amaka-styles', name: 'Amaka Styles', status: 'active', waPhoneNumberId: '100000000000001', language: 'en' };
const P12: ProductSummary = {
  id: 'prod-p12',
  shopId: AMK.id,
  code: 'P12',
  name: 'Ankara Gown',
  status: 'active',
  basePriceKobo: kobo(1_500_000),
  variants: ['S', 'M', 'L'].map((l, i) => ({ id: `v${i}`, code: `V${i + 1}`, label: l, priceKobo: kobo(1_500_000), available: l === 'M' ? 3 : 10, trackInventory: true, position: i })),
  image: null,
};

const convo = (over: Partial<ConvoState> = {}): ConvoState => ({
  activePersona: 'customer',
  customerState: 'IDLE',
  customerCtx: {},
  sellerState: null,
  sellerCtx: {},
  currentShopId: null,
  language: 'en',
  unknownInputStreak: 0,
  lastInboundAt: null,
  entryPoint: null,
  ...over,
});
const ctx = (over: Partial<RouteContext> = {}): RouteContext => ({
  now: NOW,
  firstContact: false,
  customer: { id: 'cust-1', optedOutAt: null },
  seller: null,
  currentShop: null,
  currentShopOwnerWaId: null,
  target: null,
  viewing: null,
  ...over,
});
const base = { waMessageId: 'wamid.T1', phoneNumberId: '100000000000001', fromWaId: '2348031234567', fromBsuid: null, profileName: 'Tunde', contextWamid: null, waTimestamp: NOW, raw: {} };
const textMsg = (text: string): NormalizedInboundMessage => ({ ...base, type: 'text', text });
const tapMsg = (id: string, type: 'interactive' | 'button' = 'interactive'): NormalizedInboundMessage => ({
  ...base,
  type,
  replyId: id,
  ...(type === 'interactive' ? { interactiveType: 'button_reply' as const } : {}),
});

const sends = (effects: Effect[]) => effects.filter((e): e is Extract<Effect, { type: 'send' }> => e.type === 'send');
/** Every payload the router produces must pass the one sender's validation (§8.3 rule 6, §8.4). */
function assertSendable(effects: Effect[]) {
  for (const s of sends(effects)) {
    expect(() => validateRequest({ to: { waId: '2348031234567' }, kind: s.payload.kind, intent: s.intent, payload: s.payload, idempotencyKey: `k:${s.intent}` })).not.toThrow();
  }
}
const ids = (p: OutboundPayload): string[] =>
  p.kind === 'buttons' ? p.buttons.map((b) => b.id) : p.kind === 'list' ? p.sections.flatMap((s) => s.rows.map((r) => r.id)) : [];

describe('router - hello flow (WP-04 week-1 demo)', () => {
  it('an unknown number saying "hi" gets the welcome + menu buttons (§8.1 line 2618)', () => {
    const r = route(convo(), classify(textMsg('hi')), ctx({ firstContact: true }));
    const out = sends(r.effects);
    expect(out).toHaveLength(1);
    expect(out[0]!.intent).toBe('welcome');
    expect(out[0]!.payload.kind).toBe('buttons');
    expect(ids(out[0]!.payload)).toEqual(['nav:menu', 'nav:orders', 'nav:help']);
    expect(r.next.customerState).toBe('IDLE');
    assertSendable(r.effects);
  });

  it('a returning customer with a recent shop gets the §8.5 c.menu list for that shop', () => {
    const r = route(convo({ currentShopId: AMK.id, customerCtx: { shop_at: NOW.toISOString() } }), classify(textMsg('hello')), ctx({ currentShop: AMK }));
    const out = sends(r.effects);
    expect(out[0]!.intent).toBe('menu');
    expect(ids(out[0]!.payload)).toEqual(['nav:orders', 'shop:browse:AMK', 'nav:human', 'nav:lang:pcm', 'nav:help']);
    assertSendable(r.effects);
  });

  it('a shop context older than 7 days is not continued (§8.1)', () => {
    const old = new Date(NOW.getTime() - 8 * 86_400_000).toISOString();
    const r = route(convo({ currentShopId: AMK.id, customerCtx: { shop_at: old } }), classify(textMsg('hello')), ctx({ currentShop: AMK }));
    expect(sends(r.effects)[0]!.intent).toBe('welcome');
  });
});

describe('router - deep links (§8.1, §8.2 rule 6)', () => {
  it('[AMK-P12.7Q] opens the product: VIEWING_PRODUCT + placeholder product card naming the shop', () => {
    const ev = classify(textMsg('Hi! I want Ankara Gown [AMK-P12.7Q]'));
    const r = route(convo(), ev, ctx({ target: { kind: 'product', shop: AMK, product: P12, src: '7Q' } }));
    expect(r.next.customerState).toBe('VIEWING_PRODUCT');
    expect(r.next.currentShopId).toBe(AMK.id);
    expect(r.next.customerCtx).toMatchObject({ shop_id: AMK.id, product_id: P12.id, product_ref: { shop: 'AMK', product: 'P12' }, src: '7Q' });
    expect(r.next.entryPoint).toBe('status_link');
    const [card] = sends(r.effects);
    expect(card!.intent).toBe('product_card');
    expect(card!.shopId).toBe(AMK.id);
    expect(card!.payload).toMatchObject({ kind: 'buttons' });
    const body = (card!.payload as { body: string }).body;
    expect(body).toContain('*Ankara Gown* · ₦15,000');
    expect(body).toContain('Sizes S, M, L · Only 3 left in M');
    expect(body).toContain('From *Amaka Styles* on Katalog'); // §8.3 rule 4
    expect(ids(card!.payload)).toEqual(['shop:browse:AMK', 'nav:menu']);
    assertSendable(r.effects);
  });

  it('a deep link wins in any state, including AWAITING_PAYMENT (non-blocking)', () => {
    const r = route(convo({ customerState: 'AWAITING_PAYMENT', customerCtx: { open_orders: ['KT-4821'] } }), classify(textMsg('[AMK-P12]')), ctx({ target: { kind: 'product', shop: AMK, product: P12 } }));
    expect(r.next.customerState).toBe('VIEWING_PRODUCT');
    expect(r.next.customerCtx.open_orders).toEqual(['KT-4821']);
  });

  it('a seller tapping a link to their own product gets preview mode; another seller shops as a customer', () => {
    const seller = { id: 's1', shopId: AMK.id, shopCode: 'AMK', shopName: 'Amaka Styles' };
    const own = route(convo({ activePersona: 'seller', sellerState: 'IDLE' }), classify(textMsg('[AMK-P12]')), ctx({ seller, target: { kind: 'product', shop: AMK, product: P12 } }));
    expect(own.next.activePersona).toBe('customer');
    expect((sends(own.effects)[0]!.payload as { body: string }).body).toContain('👀 Preview');
    const other = route(convo({ activePersona: 'seller', sellerState: 'IDLE' }), classify(textMsg('[AMK-P12]')), ctx({ seller: { ...seller, shopId: 'shop-mtk', shopCode: 'MTK' }, target: { kind: 'product', shop: AMK, product: P12 } }));
    expect((sends(other.effects)[0]!.payload as { body: string }).body).not.toContain('Preview');
    expect(other.next.sellerState).toBe('IDLE'); // the seller's own state is not disturbed
  });

  it('[AMK] lists the shop with prd:view rows and a "More items" row', () => {
    const items = Array.from({ length: 10 }, (_, i) => ({ code: `P${i + 1}`, name: `Item ${i + 1}`, basePriceKobo: kobo(500_000), sizes: i % 2 ? 'S, M, L' : '' }));
    const r = route(convo(), classify(textMsg('[AMK]')), ctx({ target: { kind: 'shop', shop: AMK, page: 1, items, total: 12 } }));
    const [list] = sends(r.effects);
    expect(list!.intent).toBe('shop_browse');
    expect(ids(list!.payload)).toEqual([...Array.from({ length: 9 }, (_, i) => `prd:view:AMK-P${i + 1}`), 'shop:page:AMK:2']);
    expect(r.next.customerState).toBe('IDLE');
    assertSendable(r.effects);
  });

  it('paused, unavailable and unknown shops get the §8.1 answers', () => {
    const paused = route(convo(), classify(textMsg('[AMK-P12]')), ctx({ target: { kind: 'shop_paused', shop: { ...AMK, status: 'paused' } } }));
    expect((sends(paused.effects)[0]!.payload as { body: string }).body).toBe('Amaka Styles is not taking orders right now 🙏');
    const gone = route(convo(), classify(textMsg('[AMK-P12]')), ctx({ target: { kind: 'shop_unavailable', shop: AMK } }));
    expect((sends(gone.effects)[0]!.payload as { body: string }).body).toBe('This shop is not available on Katalog.');
    const unknown = route(convo(), classify(textMsg('[ZZZ-P1]')), ctx({ target: { kind: 'unknown_shop', code: 'ZZZ' } }));
    expect(sends(unknown.effects)[0]!.intent).toBe('which_shop');
    for (const r of [paused, gone, unknown]) {
      expect(r.next.customerState).toBe('IDLE');
      assertSendable(r.effects);
    }
  });

  it('[SELL] from an unknown number starts seller onboarding with s.welcome', () => {
    const r = route(convo(), classify(textMsg('I want to sell [SELL]')), ctx({ firstContact: true }));
    expect(r.next.sellerState).toBe('ONBOARDING_NAME');
    expect(r.next.activePersona).toBe('seller');
    expect(sends(r.effects)[0]!.intent).toBe('seller_welcome');
  });
});

describe('router - taps (§8.2 rule 3, §8.4 stale taps)', () => {
  it('a malformed id gets the polite stale-tap reply, never silence', () => {
    const r = route(convo(), classify(tapMsg('nav:launch-rockets')), ctx());
    expect(sends(r.effects).map((s) => s.intent)).toEqual(['stale_tap']);
    expect(ids(sends(r.effects)[0]!.payload)).toEqual(['nav:menu']);
    assertSendable(r.effects);
  });

  it('a seller-only id from a non-seller is refused politely and changes nothing', () => {
    const before = convo();
    const r = route(before, classify(tapMsg('ord:confirm:KT-4821')), ctx());
    expect(sends(r.effects).map((s) => s.intent)).toEqual(['stale_tap']);
    expect(r.next.activePersona).toBe('customer');
    expect(r.next.customerState).toBe('IDLE');
  });

  it("a seller cannot act on another shop's product", () => {
    const seller = { id: 's2', shopId: 'shop-mtk', shopCode: 'MTK', shopName: "Mama Tobi's Kitchen" };
    const r = route(convo(), classify(tapMsg('pe:price:AMK-P12')), ctx({ seller }));
    expect(sends(r.effects).map((s) => s.intent)).toEqual(['stale_tap']);
  });

  it('nav:menu / nav:help / template quick-reply buttons are understood', () => {
    expect(sends(route(convo(), classify(tapMsg('nav:help')), ctx()).effects)[0]!.intent).toBe('help');
    expect(sends(route(convo(), classify(tapMsg('nav:menu', 'button')), ctx()).effects)[0]!.intent).toBe('welcome');
  });

  it('features of later work packages answer "coming soon" with [Menu] and name the WP', () => {
    const r = route(convo({ customerState: 'VIEWING_PRODUCT' }), classify(tapMsg('var:AMK-P12:V2')), ctx());
    expect(r.effects).toContainEqual({ type: 'todo', wp: 'WP-11', feature: 'customer var:pick' });
    expect(sends(r.effects)[0]!.intent).toBe('coming_soon');
    assertSendable(r.effects);
  });

  it('sel:mode:* remembers the persona (§8.2 rule 8)', () => {
    const seller = { id: 's1', shopId: AMK.id, shopCode: 'AMK', shopName: 'Amaka Styles' };
    const r = route(convo(), classify(tapMsg('sel:mode:seller')), ctx({ seller }));
    expect(r.next.activePersona).toBe('seller');
    expect(r.next.sellerCtx.persona_chosen).toBe(true);
    expect(r.next.sellerState).toBe('IDLE');
    expect(ids(sends(r.effects)[0]!.payload)).toEqual(['prod:add', 'sel:products', 'sel:orders', 'sp:make:AMK', 'sel:settings']);
    assertSendable(r.effects);
  });
});

describe('router - personas (§8.2 rules 7-8)', () => {
  const seller = { id: 's1', shopId: AMK.id, shopCode: 'AMK', shopName: 'Amaka Styles' };
  it('an active seller saying "hi" for the first time is asked once which mode', () => {
    const r = route(convo(), classify(textMsg('hi')), ctx({ seller }));
    expect(sends(r.effects)[0]!.intent).toBe('persona_ask');
    expect(ids(sends(r.effects)[0]!.payload)).toEqual(['sel:mode:seller', 'sel:mode:customer']);
    assertSendable(r.effects);
  });
  it('after choosing seller, "hi" gives the seller menu; a seller command is routed to the seller (WP-09)', () => {
    const c = convo({ activePersona: 'seller', sellerState: 'IDLE', sellerCtx: { persona_chosen: true } });
    expect(sends(route(c, classify(textMsg('hi')), ctx({ seller })).effects)[0]!.intent).toBe('seller_menu');
    const cmd = route(convo({ sellerCtx: { persona_chosen: true } }), classify(textMsg('change price P12 to 14000')), ctx({ seller }));
    expect(cmd.next.activePersona).toBe('seller');
    expect(cmd.effects).toContainEqual({ type: 'todo', wp: 'WP-09', feature: 'seller command (price)' });
  });
  it('after choosing customer, "hi" gets the customer path', () => {
    const r = route(convo({ sellerCtx: { persona_chosen: true } }), classify(textMsg('hi')), ctx({ seller }));
    expect(sends(r.effects)[0]!.intent).toBe('welcome');
  });
  it("a seller's photo goes to product entry (WP-07)", () => {
    const img: NormalizedInboundMessage = { ...base, type: 'image', media: { id: 'm1', caption: 'Ankara gown 15k' } };
    const r = route(convo({ sellerCtx: { persona_chosen: true } }), classify(img), ctx({ seller }));
    expect(r.effects).toContainEqual({ type: 'todo', wp: 'WP-07', feature: 'product entry from a photo' });
  });
});

describe('router - commands and errors (§8.6, §8.9)', () => {
  it('cancel resets the persona state to IDLE and clears the step, keeping carts and orders', () => {
    const c = convo({ customerState: 'CHOOSING_QTY', customerCtx: { product_id: 'p', variant_id: 'v', qty: 2, cart_id: 'cart-1', open_orders: ['KT-4821'], shop_id: AMK.id } });
    const r = route(c, classify(textMsg('Comot')), ctx());
    expect(r.next.customerState).toBe('IDLE');
    expect(r.next.customerCtx).toEqual({ cart_id: 'cart-1', open_orders: ['KT-4821'], shop_id: AMK.id });
  });

  it('stop opts out and confirms once; afterwards only one notice a day; START opts back in', () => {
    const stop = route(convo(), classify(textMsg('STOP')), ctx());
    expect(stop.effects).toContainEqual({ type: 'opt_out' });
    expect(sends(stop.effects)[0]!.intent).toBe('stop_confirm');

    const out = ctx({ customer: { id: 'c', optedOutAt: NOW } });
    const first = route(convo(), classify(textMsg('hi')), out);
    expect(sends(first.effects).map((s) => s.intent)).toEqual(['opted_out_notice']);
    const again = route(first.next, classify(textMsg('hello?')), { ...out, now: new Date(NOW.getTime() + 3_600_000) });
    expect(sends(again.effects)).toEqual([]);
    const nextDay = route(first.next, classify(textMsg('hello?')), { ...out, now: new Date(NOW.getTime() + 25 * 3_600_000) });
    expect(sends(nextDay.effects).map((s) => s.intent)).toEqual(['opted_out_notice']);

    const start = route(first.next, classify(textMsg('START')), out);
    expect(start.effects).toContainEqual({ type: 'opt_in' });
    expect(sends(start.effects)[0]!.intent).toBe('welcome');
  });

  it('human hands off to the current shop with a wa.me CTA (§8.5 c.handoff)', () => {
    const r = route(convo({ currentShopId: AMK.id, customerCtx: { shop_at: NOW.toISOString() } }), classify(textMsg('talk to seller')), ctx({ currentShop: AMK, currentShopOwnerWaId: '2348030000001' }));
    const [h] = sends(r.effects);
    expect(h!.payload).toMatchObject({ kind: 'cta_url', url: 'https://wa.me/2348030000001?text=Hi%2C%20I%20found%20your%20shop%20on%20Katalog' });
    assertSendable(r.effects);
  });

  it('VIEWING_PRODUCT: unknown text re-shows the card once, then the menu (§7.4)', () => {
    const c = convo({ customerState: 'VIEWING_PRODUCT', currentShopId: AMK.id, customerCtx: { shop_at: NOW.toISOString() } });
    const first = route(c, classify(textMsg('nice!')), ctx({ viewing: { shop: AMK, product: P12 }, currentShop: AMK }));
    expect(sends(first.effects)[0]!.intent).toBe('product_card');
    const second = route(first.next, classify(textMsg('nice!!')), ctx({ viewing: { shop: AMK, product: P12 }, currentShop: AMK }));
    expect(sends(second.effects)[0]!.intent).toBe('menu');
  });

  it('unknown text in a stateful step: hint, then menu, then offer a person (§8.9 ladder)', () => {
    let c = convo({ customerState: 'CART' });
    const intents: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = route(c, classify(textMsg('blah')), ctx());
      intents.push(sends(r.effects)[0]!.intent);
      c = r.next;
    }
    expect(intents).toEqual(['unknown_hint', 'welcome', 'offer_person']);
    expect(c.unknownInputStreak).toBe(3);
    // any valid input resets the counter
    expect(route(c, classify(textMsg('help')), ctx()).next.unknownInputStreak).toBe(0);
  });

  it('voice notes / stickers get "I can only read taps and text"; reactions get nothing', () => {
    const voice = route(convo(), classify({ ...base, type: 'audio' }), ctx());
    expect(sends(voice.effects)[0]!.intent).toBe('unsupported_media');
    expect(route(convo(), classify({ ...base, type: 'reaction' }), ctx()).effects).toEqual([]);
  });

  it('a bare shop code in IDLE opens the shop (§7.4 IDLE expected input)', () => {
    const r = route(convo(), classify(textMsg('amk')), ctx({ target: { kind: 'shop', shop: AMK, page: 1, items: [{ code: 'P1', name: 'X', basePriceKobo: kobo(100_00), sizes: '' }], total: 1 } }));
    expect(sends(r.effects)[0]!.intent).toBe('shop_browse');
  });
});

describe('idle timeout (§8.9: silent reset after 30 min)', () => {
  it('mid-flow states become IDLE with the step cleared; nothing is sent', () => {
    const c = convo({ customerState: 'CHOOSING_QTY', customerCtx: { product_id: 'p', variant_id: 'v', cart_id: 'c1' }, lastInboundAt: new Date(NOW.getTime() - 31 * 60_000) });
    const r = applyIdleTimeout(c, NOW);
    expect(r.customerState).toBe('IDLE');
    expect(r.customerCtx).toEqual({ cart_id: 'c1' });
  });
  it('does nothing within 30 min, or for CART / AWAITING_* states', () => {
    const recent = convo({ customerState: 'VIEWING_PRODUCT', lastInboundAt: new Date(NOW.getTime() - 29 * 60_000) });
    expect(applyIdleTimeout(recent, NOW)).toBe(recent);
    for (const s of ['CART', 'AWAITING_PAYMENT', 'CHECKOUT_FORM'] as CustomerState[]) {
      const c = convo({ customerState: s, lastInboundAt: new Date(NOW.getTime() - 5 * 3_600_000) });
      expect(applyIdleTimeout(c, NOW).customerState).toBe(s);
    }
  });
});
