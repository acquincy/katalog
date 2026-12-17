/**
 * Copy length tests - KATALOG.md §13.6 rule 12: render every string with worst-case variables (long shop
 * names like "Amaka Styles & Fabrics Ltd", ₦1,250,000.00 prices) and fail on overflow. §8.3 rule 6.
 */
import { describe, expect, it } from 'vitest';
import { kobo } from '@katalog/platform';
import { copyLength, enNG, fit, getCopy, SLOT_LIMITS, t, type CopyKey, type CopySlot, type CopyVars } from '@katalog/copy';

// ---- worst-case values
const SHOP = 'Amaka Styles & Fabrics Ltd - Yaba, Surulere & Ikeja Branch Fashion House'; // > 60, gets fitted
const NAME80 = 'Premium Hand-Woven Aso Oke Ankara Agbada Three-Piece Ceremonial Set With Embroide'; // 80 (caption schema max)
const PRICE = kobo(125_000_050); // ₦1,250,000.50
const BIG = kobo(99_999_999_99); // ₦999,999,999.99
const CODE = 'KT-999999';
const PCODE = 'P999999';
const VARIANT = 'Extra Extra Large XL'; // 20
const AREA = 'Lekki Phase 1, Admiralty Way, opposite the big roundabout 12'; // 60
const ADDRESS = 'A'.repeat(300);
const PERSON = 'Oluwatobiloba Chukwuemeka Abdulrahman-Adeyemi Okonkwo-Bakare'; // ~60
const BANK = 'Providus Bank Limited (formerly Unity Microfinance)';
const LINES = Array.from({ length: 30 }, () => ({ qty: 99, name: NAME80, variant: VARIANT, lineTotal: PRICE }));

type Worst = { [K in CopyKey]: keyof CopyVars<K> extends never ? null : CopyVars<K> };

const WORST: Worst = {
  'c.product_card': { name: NAME80, price: PRICE, variantSummary: `Sizes ${'XXL, '.repeat(40)}`, stockHint: 'Only 3 left in Extra Extra Large XL and more', shop: SHOP },
  'c.variant_list.header': { name: NAME80 },
  'c.variant_list.body': null,
  'c.variant_list.button': null,
  'c.variant_list.row_title': { label: NAME80 },
  'c.variant_list.row_desc': { price: BIG, left: 9999 },
  'c.qty_prompt': { name: NAME80, variant: VARIANT, price: PRICE },
  'c.qty_ask': { max: 99 },
  'c.cart': { shop: SHOP, lines: LINES, subtotal: BIG },
  'c.cart_edit.body': null,
  'c.cart_edit.button': null,
  'c.cart_edit.row_title': { name: NAME80, variant: VARIANT },
  'c.shop_browse.header': { shop: SHOP },
  'c.shop_browse.body': { n: 99999 },
  'c.shop_browse.button': null,
  'c.shop_browse.row_title': { name: NAME80 },
  'c.shop_browse.row_desc': { price: BIG, sizes: 'S, M, L, XL, XXL, XXXL, 40, 41, 42, 43, 44, 45, 46, 47, 48, Red, Black, Blue' },
  'c.shop_browse.more_row': null,
  'c.shop_web.body': { n: 99999, shop: SHOP },
  'c.shop_web.cta': null,
  'c.checkout_flow.body': null,
  'c.checkout_flow.cta': null,
  'c.checkout_flow.consent': { shop: SHOP },
  'c.order_placed': { code: CODE, shop: SHOP, total: BIG, fee: PRICE, sla: '2 hours' },
  'c.payment_details': { shop: SHOP, code: CODE, total: BIG, bankName: BANK, accountName: `KATALOG/${SHOP.toUpperCase()}`, expiresAt: '17 Dec, 12:05pm' },
  'c.account_number': { accountNumber: '9912345678' },
  'c.paid_check': null,
  'c.payment_received': { amount: BIG, code: CODE, shop: SHOP, area: AREA },
  'c.partial_payment': { received: BIG, code: CODE, outstanding: BIG, topupBank: BANK, topupAccountNumber: '9912345679' },
  'c.late_partial_refund': { code: CODE, amount: BIG },
  'c.declined': { shop: SHOP, code: CODE, reason: 'R'.repeat(400) },
  'c.expired_confirm': { shop: SHOP, code: CODE },
  'c.expired_payment': { code: CODE },
  'c.dispatched': { code: CODE, shop: SHOP },
  'c.delivered': { shop: SHOP, code: CODE },
  'c.my_orders.body': null,
  'c.my_orders.button': null,
  'c.my_orders.row_title': { code: CODE, shop: SHOP },
  'c.my_orders.row_desc': { total: BIG, status: 'Awaiting payment from customer and more words to overflow the row description' },
  'c.menu.body': null,
  'c.menu.button': null,
  'c.menu.row.orders': null,
  'c.menu.row.browse': { shop: SHOP },
  'c.menu.row.human': null,
  'c.menu.row.pidgin': null,
  'c.menu.row.help': null,
  'c.handoff.body': { shop: SHOP },
  'c.handoff.cta': null,
  'c.handoff.prefill': { code: CODE },
  'c.welcome_back': { n: 99, shop: SHOP },
  'c.unsupported_media': null,
  'c.photo_received': null,
  'c.stock_ran_out': { name: NAME80, variant: VARIANT },
  'c.price_changed': { name: NAME80, newPrice: BIG, oldPrice: BIG },
  'c.sold_out_now': null,
  'c.shop_unavailable': null,
  'c.finish_order': { code: CODE },
  'c.welcome': null,
  'c.which_shop': null,
  'c.shop_paused': { shop: SHOP },
  'c.opted_out_notice': null,
  'c.stop_confirm': null,
  'c.product_card.preview': null,
  'c.variant_summary.sizes': { labels: VARIANT.repeat(10) },
  'c.variant_summary.one': null,
  'c.stock_hint.in_stock': null,
  'c.stock_hint.low': { n: 9999, variant: VARIANT },
  'c.stock_hint.sold_out': null,
  's.persona_ask': { shop: SHOP },
  's.category.fashion': null,
  's.category.shoes_bags': null,
  's.category.food_cooked': null,
  's.category.beauty': null,
  's.category.hair': null,
  's.category.gadgets': null,
  's.category.home': null,
  's.category.kids': null,
  's.category.other': null,
  'common.coming_soon': null,
  'common.stale_tap': null,
  'btn.manage_shop': null,
  'btn.shop_as_customer': null,
  'btn.my_orders': null,
  'btn.help': null,
  's.welcome': null,
  's.name_confirm': { name: SHOP, code: 'AMKX', slug: 'amaka-styles-and-fabrics-ltd-yaba-surulere-ikeja-branch-fashion-house' },
  's.pin_flow.body': null,
  's.pin_flow.cta': null,
  's.pin_check.cta': null,
  's.ready': null,
  's.draft': { name: NAME80, price: BIG, variants: VARIANT.repeat(20), stock: '9999', policyWarning: 'W'.repeat(400) },
  's.draft_ask.price': null,
  's.draft_ask.stock': null,
  's.draft_ask.name': null,
  's.saved': { code: PCODE },
  's.edit_menu.body': { code: PCODE },
  's.edit_menu.button': null,
  's.edit_menu.row.name': null,
  's.edit_menu.row.price': null,
  's.edit_menu.row.sizes': null,
  's.edit_menu.row.stock': null,
  's.edit_menu.row.photo': null,
  's.edit_menu.row.del': null,
  's.status_howto': null,
  's.order_card': { code: CODE, itemsSummary: 'I'.repeat(600), total: BIG, fee: PRICE, customerName: PERSON, area: AREA, customerWaId: '2348031234567', sla: '2 hours' },
  's.order_more.body': { code: CODE },
  's.order_more.button': null,
  's.order_more.row.fee': null,
  's.order_more.row.view': null,
  's.order_more.row.human': null,
  's.decline_reason.body': null,
  's.decline_reason.button': null,
  's.decline_reason.row.oos': null,
  's.decline_reason.row.area': null,
  's.decline_reason.row.price': null,
  's.decline_reason.row.other': null,
  's.fee_ask': { area: AREA, customerName: PERSON },
  's.confirmed_ack': { customerName: PERSON, total: BIG },
  's.paid': { code: CODE, amount: BIG, payerName: PERSON + PERSON, payerBank: BANK, bank: BANK, address: ADDRESS },
  's.late_partial_refund': { code: CODE },
  's.expiring': { code: CODE, total: BIG },
  's.expired': { code: CODE, customerName: PERSON },
  's.orders_today': { n: 99999, sum: BIG, awaiting: 9999, paid: 9999, delivered: 9999 },
  's.products.body': { n: 99999 },
  's.products.button': null,
  's.products.row_title': { code: PCODE, name: NAME80 },
  's.products.row_desc': { price: BIG, left: 9999 },
  's.products.more_row': null,
  's.cmd_done.price': { code: PCODE, oldPrice: BIG, newPrice: BIG },
  's.low_stock': { code: PCODE, name: NAME80, variant: VARIANT, n: 9999 },
  's.policy_hold': { category: 'human hair (wigs, extensions) and other restricted things' },
  's.payout_needed': null,
  's.menu.body': null,
  's.menu.button': null,
  's.menu.row.add': null,
  's.menu.row.products': null,
  's.menu.row.orders_today': null,
  's.menu.row.status': null,
  's.menu.row.settings': null,
  's.human_ack': { hours: '24 hours' },
  'common.help': null,
  'common.error': null,
  'common.delay_prefix': null,
  'common.while_away_prefix': null,
  'common.already_confirmed': { code: CODE },
  'common.order_expired_at': { code: CODE, time: '12:05pm' },
  'common.unknown_hint': null,
  'btn.buy_1': null,
  'btn.buy_2': null,
  'btn.other_qty': null,
  'btn.choose_size': null,
  'btn.qty_1': null,
  'btn.qty_2': null,
  'btn.qty_more': null,
  'btn.checkout': null,
  'btn.add_more': null,
  'btn.edit_cart': null,
  'btn.ive_paid': null,
  'btn.need_more_time': null,
  'btn.cancel_order': null,
  'btn.see_other_items': null,
  'btn.menu': null,
  'btn.try_again': null,
  'btn.order_again': null,
  'btn.got_it': null,
  'btn.problem': null,
  'btn.talk_to_seller': null,
  'btn.talk_to_katalog': null,
  'btn.talk_to_person': null,
  'btn.continue_checkout': null,
  'btn.start_over': null,
  'btn.see_similar': null,
  'btn.see_other_sizes': null,
  'btn.checkout_rest': null,
  'btn.continue': null,
  'btn.yes_use_it': null,
  'btn.change': null,
  'btn.save': null,
  'btn.edit': null,
  'btn.cancel': null,
  'btn.make_status_post': null,
  'btn.add_another': null,
  'btn.my_products': null,
  'btn.confirm': null,
  'btn.decline': null,
  'btn.more': null,
  'btn.dispatched': null,
  'btn.delivered': null,
  'btn.undo': null,
  'btn.set_up_payouts': null,
  'btn.variant': { label: 'A very long size label name' },
};

interface Violation {
  key: string;
  slot: CopySlot;
  length: number;
  limit: number;
}

/** Render every entry of a bundle with its worst-case vars; report anything over its slot limit or empty. */
function checkBundle(bundle: Record<string, { slot: CopySlot; render: (v: never) => string }>, worst: Record<string, unknown>): Violation[] {
  const out: Violation[] = [];
  for (const [key, entry] of Object.entries(bundle)) {
    const text = entry.render((worst[key] ?? undefined) as never);
    const limit = SLOT_LIMITS[entry.slot];
    if (copyLength(text) > limit || text.trim().length === 0) out.push({ key, slot: entry.slot, length: copyLength(text), limit });
  }
  return out;
}

describe('copy/en-NG.ts length limits (§13.6 rule 12)', () => {
  it('every key has a worst-case fixture (none forgotten)', () => {
    expect(Object.keys(WORST).sort()).toEqual(Object.keys(enNG).sort());
  });

  it('every string fits its WhatsApp slot with worst-case variables', () => {
    expect(checkBundle(enNG, WORST)).toEqual([]);
  });

  it('an over-long button title fails the check', () => {
    const bad = { 'btn.too_long': { slot: 'button' as const, render: () => 'Fill delivery details' } };
    expect(checkBundle(bad, {})).toEqual([{ key: 'btn.too_long', slot: 'button', length: 21, limit: 20 }]);
  });

  it('button titles are unique (WhatsApp requires unique titles in one message)', () => {
    const titles = Object.entries(enNG)
      .filter(([k, e]) => e.slot === 'button' && k !== 'btn.variant')
      .map(([, e]) => (e as { render: () => string }).render());
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('money is formatted ₦15,000 / ₦15,000.50, never N15000 (§8.3 rule 3)', () => {
    expect(t('c.qty_prompt', { name: 'Ankara Gown', variant: 'M', price: kobo(1_500_000) })).toBe('*Ankara Gown* (M) · ₦15,000\nHow many?');
    expect(t('c.payment_received', { amount: kobo(1_500_050), code: 'KT-4821', shop: 'Amaka Styles', area: 'Yaba' })).toContain('₦15,000.50');
  });

  it('the §8.5 canonical examples render as in the catalogue', () => {
    expect(
      t('c.product_card', { name: 'Ankara Gown', price: kobo(1_500_000), variantSummary: 'Sizes S, M, L', stockHint: 'Only 3 left in M', shop: 'Amaka Styles' }),
    ).toBe('*Ankara Gown* · ₦15,000\nSizes S, M, L · Only 3 left in M\nFrom *Amaka Styles* on Katalog');
    expect(
      t('c.cart', { shop: 'Amaka Styles', lines: [{ qty: 2, name: 'Ankara Gown', variant: 'M', lineTotal: kobo(3_000_000) }], subtotal: kobo(3_000_000) }),
    ).toBe('🛒 *Your order from Amaka Styles*\n• 2× Ankara Gown (M) - ₦30,000\n*Subtotal: ₦30,000*\nDelivery fee is added at checkout.');
    expect(t('c.account_number', { accountNumber: '9912345678' })).toBe('9912345678'); // §8.3 rule 9: digits only
    expect(t('btn.confirm')).toBe('Confirm ✅');
  });

  it('D-30 rule L3 messages render exactly as approved', () => {
    expect(t('c.late_partial_refund', { code: 'KT-4821', amount: kobo(3_400_000) })).toBe(
      "Order KT-4821 had expired and ₦34,000 isn't the full amount, so we're refunding ₦34,000 to your bank.",
    );
    expect(t('s.late_partial_refund', { code: 'KT-4821' })).toBe('KT-4821: a late part-payment arrived and is being refunded.');
  });

  it('D-31: checkout Flow CTA is "Add delivery details" (20 chars) and the C3 keys exist', () => {
    expect(t('c.checkout_flow.cta')).toBe('Add delivery details');
    expect(copyLength(t('c.checkout_flow.cta'))).toBe(20);
    for (const k of [
      'c.welcome', 'c.which_shop', 'c.shop_paused', 'c.opted_out_notice', 'c.stop_confirm', 'c.product_card.preview',
      'c.variant_summary.sizes', 'c.variant_summary.one', 'c.stock_hint.in_stock', 'c.stock_hint.low', 'c.stock_hint.sold_out',
      's.persona_ask', 'common.coming_soon', 'common.stale_tap', 'btn.manage_shop', 'btn.shop_as_customer', 'btn.my_orders', 'btn.help',
    ]) expect(enNG, k).toHaveProperty([k]);
    expect(enNG['c.product_card.preview'].slot).not.toBe('footer');
  });

  it('every customer-facing body that names an order also names the shop (§8.3 rule 4)', () => {
    const c = getCopy('en');
    for (const key of ['c.order_placed', 'c.payment_details', 'c.payment_received', 'c.declined', 'c.expired_confirm', 'c.dispatched', 'c.delivered'] as const) {
      expect(c.t(key, WORST[key] as never)).toContain('Amaka Styles');
    }
  });

  it('fit() truncates on code points with an ellipsis', () => {
    expect(fit('Ankara Gown', 24)).toBe('Ankara Gown');
    expect(fit('abcdefghij', 5)).toBe('abcd…');
    expect(fit('🚚🚚🚚', 4)).toBe('🚚…');
  });

  it('unknown languages fall back to en (Pidgin is a copy file, not a code branch)', () => {
    expect(getCopy('pcm').language).toBe('en');
  });
});
