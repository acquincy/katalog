/**
 * English (Nigeria) copy - KATALOG.md §8.5 message catalogue (lines 2701-2788), §8.3 message rules
 * (2664-2675), §8.9 errors (2904), §6.9 ("Sorry for the delay"), §8.4 stale taps (2699).
 *
 * Keys follow the §8.5 catalogue (`c.*` customer, `s.*` seller) with a suffix for each part of a message
 * (`.body`, `.button`, `.row.*`). Button titles are `btn.*`. Every entry declares its slot so the length
 * test (copy/en-NG.test.ts) can render it with worst-case variables and fail on overflow (§13.6 rule 12).
 *
 * Rules honoured (§8.3): money as `₦15,000` via formatNaira (kobo integers in, never floats), the shop name
 * in every customer message, at most one emoji per line, no PIN / card / bank details asked in free text,
 * the account number alone in its own message (`c.account_number`).
 *
 * Dynamic values that can be long (product names up to 80 chars, shop names) are passed through `fit()`
 * where they land in a short slot (row titles, headers), so the limits hold by construction.
 */
import { formatNaira, type Kobo } from '@katalog/platform';

export type CopySlot =
  | 'text'
  | 'buttonsBody'
  | 'listBody'
  | 'ctaBody'
  | 'flowBody'
  | 'caption'
  | 'button'
  | 'rowTitle'
  | 'rowDesc'
  | 'listButton'
  | 'header'
  | 'footer'
  | 'ctaLabel'
  | 'flowCta'
  | 'prefill';

export interface CopyEntry<V> {
  readonly slot: CopySlot;
  readonly render: (v: V) => string;
}

const e =
  <V>(slot: CopySlot) =>
  (render: (v: V) => string): CopyEntry<V> => ({ slot, render });
/** A fixed string (no variables). */
const s = (slot: CopySlot, text: string): CopyEntry<void> => ({ slot, render: () => text });

/** Truncate to at most `max` UTF-16 units, ending with "…" when cut (never splits a surrogate pair). */
export function fit(text: string, max: number): string {
  if (text.length <= max) return text;
  let out = '';
  for (const ch of text) {
    if (out.length + ch.length > max - 1) break;
    out += ch;
  }
  return `${out.trimEnd()}…`;
}

const N = (k: Kobo): string => formatNaira(k);

export interface CartLine {
  qty: number;
  name: string;
  variant?: string | null;
  lineTotal: Kobo;
}

/** At most this many lines are listed in a cart body; the rest are summarised (keeps body <= 1024). */
const CART_MAX_LINES = 8;
const cartLines = (lines: CartLine[]): string => {
  const shown = lines.slice(0, CART_MAX_LINES).map((l) => `• ${l.qty}× ${fit(l.name, 40)}${l.variant ? ` (${fit(l.variant, 20)})` : ''} - ${N(l.lineTotal)}`);
  const rest = lines.length - shown.length;
  return rest > 0 ? `${shown.join('\n')}\n…and ${rest} more` : shown.join('\n');
};

export const enNG = {
  // ------------------------------------------------------------------ customer (§8.5.1)
  'c.product_card': e<{ name: string; price: Kobo; variantSummary: string; stockHint: string; shop: string }>('buttonsBody')(
    (v) => `*${fit(v.name, 80)}* · ${N(v.price)}\n${fit(v.variantSummary, 120)} · ${fit(v.stockHint, 60)}\nFrom *${fit(v.shop, 60)}* on Katalog`,
  ),
  'c.variant_list.header': e<{ name: string }>('header')((v) => fit(v.name, 60)),
  'c.variant_list.body': s('listBody', 'Pick a size/colour'),
  'c.variant_list.button': s('listButton', 'Choose'),
  'c.variant_list.row_title': e<{ label: string }>('rowTitle')((v) => fit(v.label, 24)),
  'c.variant_list.row_desc': e<{ price: Kobo; left: number }>('rowDesc')((v) => `${N(v.price)} · ${v.left} left`),
  'c.qty_prompt': e<{ name: string; variant: string; price: Kobo }>('buttonsBody')(
    (v) => `*${fit(v.name, 80)}* (${fit(v.variant, 20)}) · ${N(v.price)}\nHow many?`,
  ),
  'c.qty_ask': e<{ max: number }>('text')((v) => `Type how many you want (1-${v.max}) e.g. *4*`),
  'c.cart': e<{ shop: string; lines: CartLine[]; subtotal: Kobo }>('buttonsBody')(
    (v) => `🛒 *Your order from ${fit(v.shop, 60)}*\n${cartLines(v.lines)}\n*Subtotal: ${N(v.subtotal)}*\nDelivery fee is added at checkout.`,
  ),
  'c.cart_edit.body': s('listBody', 'Tap an item to remove it'),
  'c.cart_edit.button': s('listButton', 'Choose item'),
  'c.cart_edit.row_title': e<{ name: string; variant?: string | null }>('rowTitle')((v) =>
    fit(`Remove ${v.name}${v.variant ? ` (${v.variant})` : ''}`, 24),
  ),
  'c.shop_browse.header': e<{ shop: string }>('header')((v) => fit(v.shop, 60)),
  'c.shop_browse.body': e<{ n: number }>('listBody')((v) => `${v.n} items. Tap one to see photo & price.`),
  'c.shop_browse.button': s('listButton', 'See items'),
  'c.shop_browse.row_title': e<{ name: string }>('rowTitle')((v) => fit(v.name, 24)),
  'c.shop_browse.row_desc': e<{ price: Kobo; sizes?: string | null }>('rowDesc')((v) => fit(`${N(v.price)}${v.sizes ? ` · ${v.sizes}` : ''}`, 72)),
  'c.shop_browse.more_row': s('rowTitle', 'More items ▶'),
  'c.shop_web.body': e<{ n: number; shop: string }>('ctaBody')((v) => `See all ${v.n} items from ${fit(v.shop, 60)} with photos 👇`),
  'c.shop_web.cta': s('ctaLabel', 'See all items'),
  'c.checkout_flow.body': s('flowBody', 'Almost done! Add your delivery details.'),
  /** D-31 C1: "Add delivery details" (20 chars, the flow_cta limit). */
  'c.checkout_flow.cta': s('flowCta', 'Add delivery details'),
  'c.checkout_flow.consent': e<{ shop: string }>('text')((v) => `Your name, phone and address will be shared with ${fit(v.shop, 60)} for delivery.`),
  'c.order_placed': e<{ code: string; shop: string; total: Kobo; fee: Kobo; sla: string }>('text')(
    (v) =>
      `Order *${v.code}* sent to *${fit(v.shop, 60)}* ⏳\nTotal ${N(v.total)} (incl. ${N(v.fee)} delivery).\nThey usually reply within ${v.sla}. We'll message you here once they confirm. Don't pay anyone yet.`,
  ),
  'c.payment_details': e<{ shop: string; code: string; total: Kobo; bankName: string; accountName: string; expiresAt: string }>('buttonsBody')(
    (v) =>
      `✅ *${fit(v.shop, 60)}* confirmed *${v.code}*!\nPay *${N(v.total)}* by bank transfer to:\n🏦 ${fit(v.bankName, 60)}\n👤 ${fit(v.accountName, 80)}\nThis account is *only for this order* and expires ${v.expiresAt}. Payment is confirmed automatically, no need to send a receipt.`,
  ),
  /** §8.3 rule 9: the 10-digit NUBAN alone, so a long-press copies only the digits. */
  'c.account_number': e<{ accountNumber: string }>('text')((v) => v.accountNumber),
  'c.paid_check': s('text', "Checking… ⏳ Transfers usually reflect within 2 minutes. You'll get a message the moment it lands."),
  'c.payment_received': e<{ amount: Kobo; code: string; shop: string; area: string }>('text')(
    (v) => `Payment received ✅ ${N(v.amount)} for *${v.code}*.\n*${fit(v.shop, 60)}* will deliver to ${fit(v.area, 60)}. You'll get updates here.`,
  ),
  'c.partial_payment': e<{ received: Kobo; code: string; outstanding: Kobo; topupBank: string; topupAccountNumber: string }>('text')(
    (v) =>
      `We got ${N(v.received)} for *${v.code}*. ${N(v.outstanding)} is still left. Please send it to this new account, only for the balance: ${fit(v.topupBank, 60)} ${v.topupAccountNumber}`,
  ),
  /** §9.7 rule L3 (D-30): a late part-payment on an expired order, refunded in full (automatic refund, >= ₦200). */
  'c.late_partial_refund': e<{ code: string; amount: Kobo }>('text')(
    (v) => `Order ${v.code} had expired and ${N(v.amount)} isn't the full amount, so we're refunding ${N(v.amount)} to your bank.`,
  ),
  'c.declined': e<{ shop: string; code: string; reason: string }>('buttonsBody')(
    (v) => `Sorry 😔 *${fit(v.shop, 60)}* can't fulfil *${v.code}*: ${fit(v.reason, 200)}. You were not charged.`,
  ),
  'c.expired_confirm': e<{ shop: string; code: string }>('buttonsBody')(
    (v) => `*${fit(v.shop, 60)}* didn't respond to *${v.code}* in time, so we cancelled it. You were not charged.`,
  ),
  'c.expired_payment': e<{ code: string }>('buttonsBody')(
    (v) => `*${v.code}* expired because payment wasn't received. Don't send money to the old account.`,
  ),
  'c.dispatched': e<{ code: string; shop: string }>('text')((v) => `🚚 *${v.code}* is on the way from *${fit(v.shop, 60)}*!`),
  'c.delivered': e<{ shop: string; code: string }>('buttonsBody')((v) => `📦 *${fit(v.shop, 60)}* marked *${v.code}* as delivered.`),
  'c.my_orders.body': s('listBody', 'Your recent orders'),
  'c.my_orders.button': s('listButton', 'My orders'),
  'c.my_orders.row_title': e<{ code: string; shop: string }>('rowTitle')((v) => fit(`${v.code} · ${v.shop}`, 24)),
  'c.my_orders.row_desc': e<{ total: Kobo; status: string }>('rowDesc')((v) => fit(`${N(v.total)} · ${v.status}`, 72)),
  'c.menu.body': s('listBody', 'What would you like to do?'),
  'c.menu.button': s('listButton', 'Menu'),
  'c.menu.row.orders': s('rowTitle', 'My orders'),
  'c.menu.row.browse': e<{ shop: string }>('rowTitle')((v) => fit(`See ${v.shop}`, 24)),
  'c.menu.row.human': s('rowTitle', 'Talk to seller'),
  'c.menu.row.pidgin': s('rowTitle', 'Pidgin'),
  'c.menu.row.help': s('rowTitle', 'Help'),
  'c.handoff.body': e<{ shop: string }>('ctaBody')((v) => `Chat with *${fit(v.shop, 60)}* directly 👇`),
  'c.handoff.cta': s('ctaLabel', 'Chat with seller'),
  /** Pre-filled text in the wa.me link to the seller (F27: keep under 100 chars). */
  'c.handoff.prefill': e<{ code?: string | null }>('prefill')((v) => (v.code ? `Hi, about order ${v.code}` : 'Hi, I found your shop on Katalog')),
  'c.welcome_back': e<{ n: number; shop: string }>('buttonsBody')(
    (v) => `Welcome back! You have ${v.n} item${v.n === 1 ? '' : 's'} in your ${fit(v.shop, 60)} cart.`,
  ),
  'c.unsupported_media': s('text', 'I can only read taps and text for now 🙏'),
  'c.photo_received': s('buttonsBody', "Send the shop code from the status (e.g. AMK) and I'll show you what's available"),
  'c.stock_ran_out': e<{ name: string; variant?: string | null }>('buttonsBody')(
    (v) => `Sorry, *${fit(v.name, 80)}${v.variant ? ` (${fit(v.variant, 20)})` : ''}* just sold out 😔 Your cart is updated.`,
  ),
  'c.price_changed': e<{ name: string; newPrice: Kobo; oldPrice: Kobo }>('buttonsBody')(
    (v) => `Price update: ${fit(v.name, 80)} is now ${N(v.newPrice)} (was ${N(v.oldPrice)}).`,
  ),
  'c.sold_out_now': s('buttonsBody', 'This item is sold out now 😔'),
  'c.shop_unavailable': s('buttonsBody', 'This shop is not available on Katalog.'),
  'c.finish_order': e<{ code: string }>('flowBody')((v) => `Want to finish order ${v.code}?`),

  // Hello flow, §8.1 "token missing", §8.2 rules 2 and 8 - §8.5 keys added by D-31 C3.
  /** First contact without a shop: §8.1 line 2618 ("Which shop are you buying from? ...") as a BTN message. */
  'c.welcome': s(
    'buttonsBody',
    'Welcome to Katalog 👋\nWhich shop are you buying from? Type the shop code from the status (e.g. *AMK*) or the shop name.',
  ),
  'c.which_shop': s('buttonsBody', 'Which shop are you buying from? Type the shop code from the status (e.g. *AMK*) or the shop name.'),
  /** §8.1 resolution step 2 (line 2611). */
  'c.shop_paused': e<{ shop: string }>('buttonsBody')((v) => `${fit(v.shop, 60)} is not taking orders right now 🙏`),
  /** §8.2 rule 2 (line 2642), at most once a day. */
  'c.opted_out_notice': s('text', 'You turned off messages. Send START to shop again.'),
  /** §8.6 `stop`: "Confirms once". */
  'c.stop_confirm': s('text', "Done ✅ You won't get messages from Katalog any more. Send START to shop again."),
  /** §8.2 line 2656 preview footer - 85 chars, over the 60-char footer limit, so it is a body line. */
  'c.product_card.preview': s('buttonsBody', '👀 Preview: this is what customers see. Orders from your own number are test orders.'),
  'c.variant_summary.sizes': e<{ labels: string }>('buttonsBody')((v) => `Sizes ${fit(v.labels, 100)}`),
  'c.variant_summary.one': s('buttonsBody', 'One size'),
  'c.stock_hint.in_stock': s('buttonsBody', 'In stock'),
  'c.stock_hint.low': e<{ n: number; variant?: string | null }>('buttonsBody')((v) => `Only ${v.n} left${v.variant ? ` in ${fit(v.variant, 20)}` : ''}`),
  'c.stock_hint.sold_out': s('buttonsBody', 'Sold out'),

  // ------------------------------------------------------------------ seller (§8.5.2)
  's.welcome': s('text', "Welcome to Katalog 👋 Let's set up your shop in 2 minutes. What's your shop name? (e.g. *Amaka Styles*)"),
  's.name_confirm': e<{ name: string; code: string; slug: string }>('buttonsBody')(
    (v) => `Your shop: *${fit(v.name, 60)}*\nCode: *${v.code}* · Link: katalog.ng/${v.slug}`,
  ),
  's.pin_flow.body': s('flowBody', "Set a 4-digit PIN. You'll need it to change your bank account or delete your shop. Never share it, Katalog will never ask for it in chat."),
  's.pin_flow.cta': s('flowCta', 'Set PIN'),
  's.pin_check.cta': s('flowCta', 'Enter PIN'),
  's.ready': s('text', 'Shop ready ✅ To add a product, send a *photo* with a caption like:\n_Ankara gown 15000, sizes S M L, 10 in stock_'),
  's.draft': e<{ name: string; price: Kobo; variants: string; stock: string; policyWarning?: string | null }>('buttonsBody')(
    (v) =>
      `*${fit(v.name, 80)}* · ${N(v.price)}\nSizes: ${fit(v.variants, 200)} · Stock: ${fit(v.stock, 20)} each${v.policyWarning ? `\n${fit(v.policyWarning, 300)}` : ''}`,
  ),
  's.draft_ask.price': s('text', "What's the price for this one? (e.g. *15000* or *15k*)"),
  's.draft_ask.stock': s('text', 'How many do you have?'),
  's.draft_ask.name': s('text', "What's the name of this product? (e.g. *Ankara gown*)"),
  's.saved': e<{ code: string }>('buttonsBody')((v) => `Saved as *${v.code}* ✅ Customers can order it now.`),
  's.edit_menu.body': e<{ code: string }>('listBody')((v) => `What do you want to change on *${v.code}*?`),
  's.edit_menu.button': s('listButton', 'Edit'),
  's.edit_menu.row.name': s('rowTitle', 'Name'),
  's.edit_menu.row.price': s('rowTitle', 'Price'),
  's.edit_menu.row.sizes': s('rowTitle', 'Sizes'),
  's.edit_menu.row.stock': s('rowTitle', 'Stock'),
  's.edit_menu.row.photo': s('rowTitle', 'Photo'),
  's.edit_menu.row.del': s('rowTitle', 'Delete'),
  's.status_howto': s('text', 'Forward the picture above to your status: tap and hold → *Forward* → *My status*. The link stays in the caption.'),
  's.order_card': e<{ code: string; itemsSummary: string; total: Kobo; fee: Kobo; customerName: string; area: string; customerWaId: string; sla: string }>(
    'buttonsBody',
  )(
    (v) =>
      `🛍️ *New order ${v.code}*\n${fit(v.itemsSummary, 400)}\nTotal *${N(v.total)}* (${N(v.fee)} delivery)\n👤 ${fit(v.customerName, 60)} · ${fit(v.area, 60)}\n📞 wa.me/${v.customerWaId}\nConfirm within ${v.sla}.`,
  ),
  's.order_more.body': e<{ code: string }>('listBody')((v) => `${v.code} options`),
  's.order_more.button': s('listButton', 'Options'),
  's.order_more.row.fee': s('rowTitle', 'Change delivery fee'),
  's.order_more.row.view': s('rowTitle', 'Full address'),
  's.order_more.row.human': s('rowTitle', 'Chat with customer'),
  's.decline_reason.body': s('listBody', 'Why are you declining?'),
  's.decline_reason.button': s('listButton', 'Choose reason'),
  's.decline_reason.row.oos': s('rowTitle', 'Out of stock'),
  's.decline_reason.row.area': s('rowTitle', "Can't deliver there"),
  's.decline_reason.row.price': s('rowTitle', 'Price changed'),
  's.decline_reason.row.other': s('rowTitle', 'Other'),
  's.fee_ask': e<{ area: string; customerName: string }>('text')(
    (v) => `Type the delivery fee for ${fit(v.area, 60)} in naira (e.g. *2500*). We'll update the total and send it to ${fit(v.customerName, 60)}.`,
  ),
  's.confirmed_ack': e<{ customerName: string; total: Kobo }>('text')(
    (v) => `Confirmed ✅ ${fit(v.customerName, 60)} has been sent payment details for ${N(v.total)}. We'll tell you the moment money lands. Don't release goods before then.`,
  ),
  's.paid': e<{ code: string; amount: Kobo; payerName: string; payerBank: string; bank: string; address: string }>('buttonsBody')(
    (v) =>
      `💰 *PAID: ${v.code}*\n${N(v.amount)} from ${fit(v.payerName, 80)} (${fit(v.payerBank, 60)}).\nSettles to your ${fit(v.bank, 60)} account per your plan.\nDeliver to: ${fit(v.address, 300)}`,
  ),
  /** §9.7 rule L3 (D-30): seller side of a late part-payment refund. */
  's.late_partial_refund': e<{ code: string }>('text')((v) => `${v.code}: a late part-payment arrived and is being refunded.`),
  's.expiring': e<{ code: string; total: Kobo }>('buttonsBody')((v) => `⏳ *${v.code}* (${N(v.total)}) expires in 30 min.`),
  's.expired': e<{ code: string; customerName: string }>('text')(
    (v) => `*${v.code}* expired, so ${fit(v.customerName, 60)} was told you were unavailable. Tip: reply faster to get more orders.`,
  ),
  's.orders_today': e<{ n: number; sum: Kobo; awaiting: number; paid: number; delivered: number }>('text')(
    (v) => `Today: ${v.n} orders · ${N(v.sum)}\n⏳ ${v.awaiting} awaiting you · 💰 ${v.paid} paid · 📦 ${v.delivered} delivered\nTap an order code to open it.`,
  ),
  's.products.body': e<{ n: number }>('listBody')((v) => `Your products (${v.n})`),
  's.products.button': s('listButton', 'My products'),
  's.products.row_title': e<{ code: string; name: string }>('rowTitle')((v) => fit(`${v.code} ${v.name}`, 24)),
  's.products.row_desc': e<{ price: Kobo; left: number }>('rowDesc')((v) => `${N(v.price)} · ${v.left} left`),
  's.products.more_row': s('rowTitle', 'More products ▶'),
  's.cmd_done.price': e<{ code: string; oldPrice: Kobo; newPrice: Kobo }>('buttonsBody')(
    (v) => `*${v.code}* price changed: ${N(v.oldPrice)} → ${N(v.newPrice)} ✅`,
  ),
  's.low_stock': e<{ code: string; name: string; variant?: string | null; n: number }>('text')(
    (v) =>
      `⚠️ *${v.code}* ${fit(v.name, 80)}${v.variant ? ` (${fit(v.variant, 20)})` : ''} has ${v.n} left. Send *restock ${v.code}${v.variant ? ` ${fit(v.variant, 20)}` : ''} 10* to add more.`,
  ),
  's.policy_hold': e<{ category: string }>('text')(
    (v) => `We can't list this item on Katalog (WhatsApp doesn't allow ${fit(v.category, 40)} in shops). It's saved as hidden. Reply *help policy* to learn more.`,
  ),
  's.payout_needed': s('buttonsBody', 'Add your bank account first so customers can pay you.'),
  's.menu.body': s('listBody', 'What do you want to do?'),
  's.menu.button': s('listButton', 'Menu'),
  's.menu.row.add': s('rowTitle', 'Add product'),
  's.menu.row.products': s('rowTitle', 'My products'),
  's.menu.row.orders_today': s('rowTitle', 'Orders today'),
  's.menu.row.status': s('rowTitle', 'Make status post'),
  's.menu.row.settings': s('rowTitle', 'Settings'),
  's.human_ack': e<{ hours: string }>('text')((v) => `A Katalog person will reply here within ${v.hours}.`),

  /** Shop category picker rows (D-26; §3.3 J1 labels, list row title <= 24). Codes: modules/catalog SHOP_CATEGORIES. */
  's.category.fashion': s('rowTitle', 'Clothes & fashion'),
  's.category.shoes_bags': s('rowTitle', 'Shoes & bags'),
  's.category.food_cooked': s('rowTitle', 'Food & drinks (cooked)'),
  's.category.beauty': s('rowTitle', 'Beauty & skincare'),
  's.category.hair': s('rowTitle', 'Hair care & accessories'),
  's.category.gadgets': s('rowTitle', 'Phones & gadgets'),
  's.category.home': s('rowTitle', 'Home & kitchen'),
  's.category.kids': s('rowTitle', 'Kids & baby'),
  's.category.other': s('rowTitle', 'Something else'),

  /** §8.2 rule 8 (line 2648): an active seller says something ambiguous - ask once (D-31 C3). */
  's.persona_ask': e<{ shop: string }>('buttonsBody')((v) => `Hi 👋 Do you want to manage *${fit(v.shop, 60)}* or shop as a customer?`),

  // ------------------------------------------------------------------ both / errors (§8.4, §8.9, §6.9)
  'common.help': s(
    'buttonsBody',
    'Katalog helps you order from WhatsApp shops 🛍️\nTap a product link from a seller’s status to see it here.\nPay only after the seller confirms your order.',
  ),
  'common.error': s('buttonsBody', 'Sorry, something went wrong on our side. Please try again in a minute 🙏'),
  /** §6.9: prefix when answering a message that waited > 10 min. */
  'common.delay_prefix': s('text', 'Sorry for the delay 🙏'),
  /** §8.9: prefix of a deferred message released on the user's next inbound. */
  'common.while_away_prefix': s('text', 'While you were away:'),
  'common.already_confirmed': e<{ code: string }>('text')((v) => `${v.code} is already confirmed ✅`),
  'common.order_expired_at': e<{ code: string; time: string }>('text')((v) => `${v.code} expired at ${v.time}. Ask the customer to order again.`),
  'common.unknown_hint': s('text', "Sorry, I didn't get that. Please tap one of the buttons above."),

  /** A feature whose work package has not landed yet (week-1 build). Never a dead end: offers [Menu] (D-31 C3). */
  'common.coming_soon': s('buttonsBody', "That's not ready yet 🙏 It's coming soon. Tap *Menu* to continue."),
  /** §8.4 stale taps (line 2699): a malformed / unknown / unauthorised button id still gets an answer. */
  'common.stale_tap': s('buttonsBody', 'That button has expired 🙏 Tap *Menu* to continue.'),

  // ------------------------------------------------------------------ button titles (F9: <= 20)
  'btn.buy_1': s('button', 'Buy 1'),
  'btn.buy_2': s('button', 'Buy 2'),
  'btn.other_qty': s('button', 'Other qty'),
  'btn.choose_size': s('button', 'Choose size'),
  'btn.qty_1': s('button', '1'),
  'btn.qty_2': s('button', '2'),
  'btn.qty_more': s('button', 'More…'),
  'btn.checkout': s('button', 'Checkout ✅'),
  'btn.add_more': s('button', 'Add more'),
  'btn.edit_cart': s('button', 'Edit cart'),
  'btn.ive_paid': s('button', "I've paid"),
  'btn.need_more_time': s('button', 'Need more time'),
  'btn.cancel_order': s('button', 'Cancel order'),
  'btn.see_other_items': s('button', 'See other items'),
  'btn.menu': s('button', 'Menu'),
  'btn.try_again': s('button', 'Try again'),
  'btn.order_again': s('button', 'Order again'),
  'btn.got_it': s('button', 'Got it ✅'),
  'btn.problem': s('button', "There's a problem"),
  'btn.talk_to_seller': s('button', 'Talk to seller'),
  'btn.talk_to_katalog': s('button', 'Talk to Katalog'),
  'btn.talk_to_person': s('button', 'Talk to a person'),
  'btn.continue_checkout': s('button', 'Continue to checkout'),
  'btn.start_over': s('button', 'Start over'),
  'btn.see_similar': s('button', 'See similar'),
  'btn.see_other_sizes': s('button', 'See other sizes'),
  'btn.checkout_rest': s('button', 'Checkout rest'),
  'btn.continue': s('button', 'Continue'),
  'btn.yes_use_it': s('button', 'Yes, use it'),
  'btn.change': s('button', 'Change'),
  'btn.save': s('button', 'Save ✅'),
  'btn.edit': s('button', 'Edit'),
  'btn.cancel': s('button', 'Cancel'),
  'btn.make_status_post': s('button', 'Make status post'),
  'btn.add_another': s('button', 'Add another'),
  'btn.my_products': s('button', 'My products'),
  'btn.confirm': s('button', 'Confirm ✅'),
  'btn.decline': s('button', 'Decline'),
  'btn.more': s('button', 'More'),
  'btn.dispatched': s('button', 'Dispatched 🚚'),
  'btn.delivered': s('button', 'Delivered ✅'),
  'btn.undo': s('button', 'Undo'),
  'btn.set_up_payouts': s('button', 'Set up payouts'),
  'btn.manage_shop': s('button', 'Manage my shop'),
  'btn.shop_as_customer': s('button', 'Shop as customer'),
  'btn.my_orders': s('button', 'My orders'),
  'btn.help': s('button', 'Help'),
  /** A variant label used as a button title (seller-provided, <= 20 by the caption schema; fitted anyway). */
  'btn.variant': e<{ label: string }>('button')((v) => fit(v.label, 20)),
} as const satisfies Record<string, CopyEntry<never>>;

export type CopyKey = keyof typeof enNG;
type RenderArg<K extends CopyKey> = Parameters<(typeof enNG)[K]['render']>;
/** Variables a key needs (`{}`-like `never` keys for fixed strings). */
export type CopyVars<K extends CopyKey> = RenderArg<K> extends [infer V] ? (V extends void ? Record<never, never> : V) : Record<never, never>;
