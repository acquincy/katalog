/**
 * Message composers - KATALOG.md §8.5 (catalogue: content, buttons, IDs), §8.3 (one message one decision, shop
 * name in every customer message, money as ₦15,000, no dead ends). Pure: copy + ids in, OutboundPayload out.
 * Every string comes from `/copy` (§13.6 rule 12); every id from the §8.4 codec.
 */
import { getCopy, type Copy } from '@katalog/copy';
import type { ListRow, OutboundPayload, ReplyButton } from '@katalog/notify';
import type { ProductListItem, ProductSummary, ShopSummary } from '@katalog/catalog';
import { buildId } from './ids.js';

/** Rows per page of `c.shop_browse` when more pages follow (row 10 = "More items ▶", §8.5). */
export const SHOP_PAGE_SIZE = 9;
/** Stock at or below this shows "Only N left" (§8.5 example "Only 3 left in M"). */
export const LOW_STOCK_HINT = 3;

const copy = (language: string): Copy => getCopy(language);

type FixedKey = 'btn.menu' | 'btn.my_orders' | 'btn.help' | 'btn.manage_shop' | 'btn.shop_as_customer' | 'btn.talk_to_person' | 'btn.talk_to_seller' | 'btn.see_other_items';
const btn = (c: Copy, key: FixedKey, id: string): ReplyButton => ({ id, title: c.t(key) });

export const menuButton = (c: Copy): ReplyButton => btn(c, 'btn.menu', buildId.nav('menu'));

/** First contact without a shop (§8.1 line 2618 as buttons [Menu] [My orders] [Help]; D-31 C3). */
export function welcome(language: string): OutboundPayload {
  const c = copy(language);
  return {
    kind: 'buttons',
    body: c.t('c.welcome'),
    buttons: [menuButton(c), btn(c, 'btn.my_orders', buildId.nav('orders')), btn(c, 'btn.help', buildId.nav('help'))],
  };
}

/** A token or code for a shop that does not exist: ask which shop (§8.1 "When the token is missing"). */
export function whichShop(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('c.which_shop'), buttons: [menuButton(c), btn(c, 'btn.help', buildId.nav('help'))] };
}

/** `c.menu` (§8.5): rows nav:orders, shop:browse:<current>, nav:human, nav:lang:pcm, nav:help. */
export function customerMenu(language: string, shop: Pick<ShopSummary, 'shortCode' | 'name'> | null): OutboundPayload {
  const c = copy(language);
  const rows: ListRow[] = [{ id: buildId.nav('orders'), title: c.t('c.menu.row.orders') }];
  if (shop) {
    rows.push({ id: buildId.shopBrowse(shop.shortCode), title: c.t('c.menu.row.browse', { shop: shop.name }) });
    rows.push({ id: buildId.nav('human'), title: c.t('c.menu.row.human') });
  }
  rows.push({ id: buildId.navLang('pcm'), title: c.t('c.menu.row.pidgin') });
  rows.push({ id: buildId.nav('help'), title: c.t('c.menu.row.help') });
  return { kind: 'list', body: c.t('c.menu.body'), buttonText: c.t('c.menu.button'), sections: [{ rows }] };
}

/** Seller menu (§8.6 `menu` for sellers: Add product, My products, Orders today, Make status post, Settings). */
export function sellerMenu(language: string, shopCode: string): OutboundPayload {
  const c = copy(language);
  const rows: ListRow[] = [
    { id: buildId.prodAdd(), title: c.t('s.menu.row.add') },
    { id: buildId.sel('products'), title: c.t('s.menu.row.products') },
    { id: buildId.sel('orders'), title: c.t('s.menu.row.orders_today') },
    { id: buildId.sp(shopCode), title: c.t('s.menu.row.status') },
    { id: buildId.sel('settings'), title: c.t('s.menu.row.settings') },
  ];
  return { kind: 'list', body: c.t('s.menu.body'), buttonText: c.t('s.menu.button'), sections: [{ rows }] };
}

/** §8.2 rule 8: [Manage my shop] sel:mode:seller / [Shop as customer] sel:mode:customer. */
export function personaAsk(language: string, shopName: string): OutboundPayload {
  const c = copy(language);
  return {
    kind: 'buttons',
    body: c.t('s.persona_ask', { shop: shopName }),
    buttons: [btn(c, 'btn.manage_shop', buildId.selMode('seller')), btn(c, 'btn.shop_as_customer', buildId.selMode('customer'))],
  };
}

/** §8.6 help: "3-line help + [Menu] [Talk to a person]". */
export function help(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('common.help'), buttons: [menuButton(c), btn(c, 'btn.talk_to_person', buildId.nav('human'))] };
}

export function comingSoon(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('common.coming_soon'), buttons: [menuButton(c)] };
}

export function staleTap(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('common.stale_tap'), buttons: [menuButton(c)] };
}

export function text(body: string): OutboundPayload {
  return { kind: 'text', body };
}

/** §8.9 unknown free text, 1st time: the step's hint (the step's own prompt is WP-11). */
export function unknownHint(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('common.unknown_hint'), buttons: [menuButton(c)] };
}

/** §8.9 unknown free text, 3rd time: offer a person. */
export function offerPerson(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('common.unknown_hint'), buttons: [btn(c, 'btn.talk_to_seller', buildId.nav('human')), menuButton(c)] };
}

/** §8.9: voice note / sticker / location ... "I can only read taps and text for now 🙏" + current step. */
export function unsupportedMedia(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('c.unsupported_media'), buttons: [menuButton(c)] };
}

/** §8.9: a customer sends a photo ("do you have this?") - Stage 1 answer. */
export function photoReceived(language: string, canTalkToSeller: boolean): OutboundPayload {
  const c = copy(language);
  const buttons = canTalkToSeller ? [btn(c, 'btn.talk_to_seller', buildId.nav('human')), menuButton(c)] : [menuButton(c)];
  return { kind: 'buttons', body: c.t('c.photo_received'), buttons };
}

export function shopPaused(language: string, shop: ShopSummary): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('c.shop_paused', { shop: shop.name }), buttons: [menuButton(c)] };
}

export function shopUnavailable(language: string): OutboundPayload {
  const c = copy(language);
  return { kind: 'buttons', body: c.t('c.shop_unavailable'), buttons: [menuButton(c)] };
}

/** `c.handoff` (§8.5): CTA URL to the seller's own WhatsApp. */
export function handoff(language: string, shop: ShopSummary, sellerWaId: string, orderCode: string | null): OutboundPayload {
  const c = copy(language);
  const prefill = c.t('c.handoff.prefill', { code: orderCode });
  return {
    kind: 'cta_url',
    body: c.t('c.handoff.body', { shop: shop.name }),
    buttonText: c.t('c.handoff.cta'),
    url: `https://wa.me/${sellerWaId}?text=${encodeURIComponent(prefill)}`,
  };
}

export function stopConfirm(language: string): OutboundPayload {
  return text(copy(language).t('c.stop_confirm'));
}

export function optedOutNotice(language: string): OutboundPayload {
  return text(copy(language).t('c.opted_out_notice'));
}

/** `s.welcome` - the first seller-onboarding prompt (§8.5.2). The rest of onboarding is WP-06. */
export function sellerWelcome(language: string): OutboundPayload {
  return text(copy(language).t('s.welcome'));
}

// ------------------------------------------------------------------------------------------ catalogue

function soldOut(p: ProductSummary): boolean {
  if (p.status === 'out_of_stock' || p.status === 'archived') return true;
  const tracked = p.variants.filter((v) => v.trackInventory);
  return p.variants.length > 0 && tracked.length === p.variants.length && tracked.every((v) => v.available <= 0);
}

function stockHint(c: Copy, p: ProductSummary): string {
  if (soldOut(p)) return c.t('c.stock_hint.sold_out');
  const low = p.variants.filter((v) => v.trackInventory && v.available > 0 && v.available <= LOW_STOCK_HINT).sort((a, b) => a.available - b.available)[0];
  if (low) return c.t('c.stock_hint.low', { n: low.available, variant: p.variants.length > 1 ? low.label : null });
  return c.t('c.stock_hint.in_stock');
}

function variantSummary(c: Copy, p: ProductSummary): string {
  return p.variants.length > 1 ? c.t('c.variant_summary.sizes', { labels: p.variants.map((v) => v.label).join(', ') }) : c.t('c.variant_summary.one');
}

/** Lowest price across variants (the card shows "from" price the way the seller set it: base or variant). */
function displayPrice(p: ProductSummary) {
  return p.variants.length ? p.variants.reduce((m, v) => (v.priceKobo < m ? v.priceKobo : m), p.variants[0]!.priceKobo) : p.basePriceKobo;
}

/**
 * Product card PLACEHOLDER (week 1). The body is the real `c.product_card` copy from DB data; the image header
 * and the variant / quantity buttons (`var:AMK-P12:V1..3`, `var:list:…`, `qty:…`) are the full card in
 * TODO(WP-11, with WP-08 media). Until then: [See other items] [Menu], so there is no dead end.
 */
export function productCard(language: string, shop: ShopSummary, p: ProductSummary, opts: { preview?: boolean } = {}): OutboundPayload {
  const c = copy(language);
  let body = c.t('c.product_card', { name: p.name, price: displayPrice(p), variantSummary: variantSummary(c, p), stockHint: stockHint(c, p), shop: shop.name });
  if (opts.preview) body = `${body}\n${c.t('c.product_card.preview')}`;
  return {
    kind: 'buttons',
    body,
    buttons: [btn(c, 'btn.see_other_items', buildId.shopBrowse(shop.shortCode)), menuButton(c)],
  };
}

/** `c.shop_browse` (§8.5): LIST of products, row 10 = `shop:page:AMK:<n+1>` "More items ▶". */
export function shopBrowse(language: string, shop: ShopSummary, page: number, items: ProductListItem[], total: number): OutboundPayload {
  const c = copy(language);
  if (items.length === 0) return shopPaused(language, shop); // nothing orderable right now
  const offset = (page - 1) * SHOP_PAGE_SIZE;
  const hasMore = total > offset + items.length && items.length > SHOP_PAGE_SIZE - 1;
  const shown = hasMore ? items.slice(0, SHOP_PAGE_SIZE) : items.slice(0, SHOP_PAGE_SIZE + 1);
  const rows: ListRow[] = shown.map((it) => ({
    id: buildId.prdView(shop.shortCode, it.code),
    title: c.t('c.shop_browse.row_title', { name: it.name }),
    description: c.t('c.shop_browse.row_desc', { price: it.basePriceKobo, sizes: it.sizes || null }),
  }));
  if (hasMore) rows.push({ id: buildId.shopPage(shop.shortCode, page + 1), title: c.t('c.shop_browse.more_row') });
  return {
    kind: 'list',
    header: c.t('c.shop_browse.header', { shop: shop.name }),
    body: c.t('c.shop_browse.body', { n: total }),
    buttonText: c.t('c.shop_browse.button'),
    sections: [{ rows }],
  };
}
