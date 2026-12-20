/**
 * The pure router - KATALOG.md §8.2 routing rules (lines 2635-2650, first match wins), §7.4 state handlers,
 * §8.6 commands, §8.9 errors / idle / hard reset, §13.6 rule 7 (no I/O: `route(convo, event, ctx) ->
 * { next, effects }`). Everything it needs from the database is resolved by the runner into `RouteContext`.
 *
 * Week-1 scope (WP-04): routing for every rule, persona resolution, the hello flow, deep link -> product card
 * placeholder, shop browse list, global commands (menu, help, cancel, stop/start, human). Features owned by
 * later work packages emit a `todo` effect naming the WP and answer `common.coming_soon` with [Menu] (never a
 * dead end, §8.3 rule 7).
 */
import { isStartWord } from './commands.js';
import type { GlobalCommand } from './commands.js';
import type { DeepLinkToken } from './deeplink.js';
import { personaOf, shopOf, type ParsedId } from './ids.js';
import * as M from './messages.js';
import { CUSTOMER_IDLE_TIMEOUT_STATES, IDLE_TIMEOUT_MS, customerTransition, sellerTransition, type CustomerEvent, type SellerEvent } from './states.js';
import type { ConvoState, CustomerCtx, Effect, InboundEvent, ResolvedTarget, RouteContext, RouteResult } from './types.js';
import type { OutboundPayload } from '@katalog/notify';

const DAY_MS = 24 * 3_600_000;
/** §8.1: "If the conversation has a current_shop_id from the last 7 days, continue there." */
export const SHOP_CONTEXT_MS = 7 * DAY_MS;
/** Step context cleared by `cancel` / idle (§8.9 hard reset: variant_id, qty, draft; never carts/orders). */
const CUSTOMER_STEP_KEYS = ['product_id', 'product_ref', 'variant_id', 'qty'] as const;

// --------------------------------------------------------------------------------------- idle timeout

/**
 * §8.9 "Idle mid-flow > 30 min: state becomes IDLE silently. Nothing is sent." Applied lazily when the next
 * message arrives (equivalent, and costs no job). The "Welcome back! You have 2 items in your cart" reply needs
 * carts: TODO(WP-11).
 */
export function applyIdleTimeout(c: ConvoState, now: Date): ConvoState {
  if (!c.lastInboundAt || now.getTime() - c.lastInboundAt.getTime() <= IDLE_TIMEOUT_MS) return c;
  if (!CUSTOMER_IDLE_TIMEOUT_STATES.has(c.customerState)) return c;
  const t = customerTransition(c.customerState, 'idle_timeout');
  if (t.rejected) return c;
  return { ...c, customerState: t.state, customerCtx: clearStep(c.customerCtx), unknownInputStreak: 0 };
}

function clearStep(ctx: CustomerCtx): CustomerCtx {
  const next = { ...ctx };
  for (const k of CUSTOMER_STEP_KEYS) delete next[k];
  return next;
}

// --------------------------------------------------------------------------------------------- builder

class Turn {
  next: ConvoState;
  readonly effects: Effect[] = [];
  constructor(
    convo: ConvoState,
    readonly ctx: RouteContext,
  ) {
    this.next = { ...convo, customerCtx: { ...convo.customerCtx }, sellerCtx: { ...convo.sellerCtx } };
  }
  get lang(): string {
    return this.next.language;
  }
  send(intent: string, payload: OutboundPayload, shopId: string | null = null): this {
    this.effects.push({ type: 'send', intent, payload, shopId });
    return this;
  }
  todo(wp: string, feature: string): this {
    this.effects.push({ type: 'todo', wp, feature });
    return this.send('coming_soon', M.comingSoon(this.lang));
  }
  log(level: 'info' | 'warn', evt: string, data?: Record<string, unknown>): this {
    this.effects.push({ type: 'log', level, evt, ...(data ? { data } : {}) });
    return this;
  }
  valid(): this {
    this.next.unknownInputStreak = 0;
    return this;
  }
  customer(event: CustomerEvent): boolean {
    const t = customerTransition(this.next.customerState, event);
    if (t.rejected) {
      this.log('warn', 'conversation.transition_rejected', { machine: 'customer', state: t.state, event: t.event });
      return false;
    }
    this.next.customerState = t.state;
    return true;
  }
  seller(event: SellerEvent): boolean {
    const t = sellerTransition(this.next.sellerState, event);
    if (t.rejected) {
      this.log('warn', 'conversation.transition_rejected', { machine: 'seller', state: t.state, event: t.event });
      return false;
    }
    this.next.sellerState = t.state;
    return true;
  }
  done(rule: string): RouteResult {
    return { next: this.next, effects: this.effects, rule };
  }
}

/** The shop to continue with: current_shop_id set within the last 7 days (§8.1). */
function recentShop(t: Turn) {
  const shop = t.ctx.currentShop;
  if (!shop) return null;
  const at = t.next.customerCtx.shop_at ? Date.parse(t.next.customerCtx.shop_at) : NaN;
  if (Number.isFinite(at) && t.ctx.now.getTime() - at > SHOP_CONTEXT_MS) return null;
  return shop;
}

const isOnboarding = (c: ConvoState) => c.sellerState === 'ONBOARDING_NAME' || c.sellerState === 'ONBOARDING_PIN';

// ----------------------------------------------------------------------------------------------- route

export function route(convo: ConvoState, ev: InboundEvent, ctx: RouteContext): RouteResult {
  const t = new Turn(convo, ctx);

  if (ev.kind === 'reaction') return t.done('reaction'); // a reaction is not a message to answer

  // Rule 2 - opted-out customer (a seller managing their shop is not a customer here).
  if (ctx.customer?.optedOutAt && !ctx.seller) {
    if (ev.kind === 'text' && isStartWord(ev.text)) {
      t.effects.push({ type: 'opt_in' });
      t.valid();
      customerMenuOrWelcome(t);
      return t.done('2.start');
    }
    const last = t.next.customerCtx.opt_out_notice_at ? Date.parse(t.next.customerCtx.opt_out_notice_at) : NaN;
    if (!Number.isFinite(last) || ctx.now.getTime() - last >= DAY_MS) {
      t.next.customerCtx.opt_out_notice_at = ctx.now.toISOString();
      t.send('opted_out_notice', M.optedOutNotice(t.lang));
    }
    return t.done('2.opted_out');
  }

  // Rule 3 - taps: the id prefix fixes the persona.
  if (ev.kind === 'tap') return routeTap(t, ev.parsed, ev.rawId);

  // Rule 4 - Flow completion: flow_token prefix.
  if (ev.kind === 'flow') {
    t.valid();
    const tok = ev.token ?? '';
    if (tok.startsWith('chk:')) return t.todo('WP-12', 'checkout Flow submission').done('4.checkout');
    if (tok.startsWith('pin:')) return t.todo('WP-06', 'PIN Flow').done('4.pin');
    if (tok.startsWith('bulk:')) return t.todo('WP-07', 'bulk product add Flow').done('4.bulk');
    return t.send('stale_tap', M.staleTap(t.lang)).log('warn', 'conversation.flow_token_unknown').done('4.unknown');
  }

  // Rule 5 - native cart (Stage 2).
  if (ev.kind === 'native_order') return t.valid().todo('Stage 2', 'native cart checkout').done('5.native_order');

  // Rule 6 - a deep-link token makes this a customer message, even from a seller.
  const token = ev.kind === 'text' || ev.kind === 'image' ? ev.token : null;
  if (token?.reserved) return routeReserved(t, token);
  if (token && ctx.target) return openTarget(t, ctx.target, token);

  const command = ev.kind === 'text' ? ev.command : null;

  // Seller onboarding in progress (persona seller, not yet an active seller): WP-06 owns the steps.
  if (!ctx.seller && isOnboarding(convo) && convo.activePersona === 'seller') return routeOnboarding(t, ev, command);

  if (ctx.seller) {
    // Rule 7 - an active seller's image, seller command, or chosen seller persona.
    const sellerish = ev.kind === 'image' || (ev.kind === 'text' && ev.sellerCommand !== null) || convo.activePersona === 'seller';
    if (sellerish) {
      t.next.activePersona = 'seller';
      if (t.next.sellerState === null) t.next.sellerState = 'IDLE';
      return routeSeller(t, ev, command);
    }
    // Rule 8 - ambiguous text from a seller who has not chosen a mode yet: ask once.
    const ambiguous = ev.kind === 'text' && (command === null || command === 'menu') && !ctx.target; // a bare word like "hi" is only a shop code if that shop exists
    if (ambiguous && !convo.sellerCtx.persona_chosen) {
      return t.send('persona_ask', M.personaAsk(t.lang, ctx.seller.shopName)).done('8.persona_ask');
    }
  }

  // Rules 9 and 10 - customer persona.
  return routeCustomer(t, ev, command);
}

// ---------------------------------------------------------------------------------------------- taps

function routeTap(t: Turn, id: ParsedId | null, rawId: string): RouteResult {
  if (!id) {
    // §8.4 stale taps: never silent, never repeat an action.
    return t.send('stale_tap', M.staleTap(t.lang)).log('warn', 'conversation.tap_malformed', { id: rawId.slice(0, 64) }).done('3.malformed');
  }
  const persona = personaOf(id);
  const { ctx } = t;

  if (persona === 'seller') {
    // Authorise: a seller action needs the sender to be an active seller (of that shop when the id names one).
    const shop = shopOf(id);
    if (!ctx.seller || (shop !== null && shop !== ctx.seller.shopCode)) {
      if (id.domain === 'onb' && isOnboarding(t.next)) return routeOnboardingTap(t, id);
      return t.send('stale_tap', M.staleTap(t.lang)).log('warn', 'conversation.tap_unauthorised', { domain: id.domain }).done('3.unauthorised');
    }
    t.valid();
    if (id.domain === 'sel' && id.action === 'mode') {
      t.next.activePersona = id.mode;
      t.next.sellerCtx.persona_chosen = true;
      if (id.mode === 'seller') {
        if (t.next.sellerState === null) t.next.sellerState = 'IDLE';
        return t.send('seller_menu', M.sellerMenu(t.lang, ctx.seller.shopCode), ctx.seller.shopId).done('3.sel_mode_seller');
      }
      customerMenuOrWelcome(t);
      return t.done('3.sel_mode_customer');
    }
    t.next.activePersona = 'seller';
    if (t.next.sellerState === null) t.next.sellerState = 'IDLE';
    switch (id.domain) {
      case 'prod':
        return t.todo('WP-07', `product draft ${id.action}`).done('3.seller');
      case 'pe':
      case 'cmd':
        return t.todo('WP-09', `seller ${id.domain}:${id.action}`).done('3.seller');
      case 'sp':
        return t.todo('WP-18', 'make status post').done('3.seller');
      case 'sel':
        return t.todo(id.action === 'products' ? 'WP-09' : 'WP-18', `sel:${id.action}`).done('3.seller');
      case 'ord':
      case 'dec':
        return t.todo('WP-13', `order ${id.domain}:${id.action}`).done('3.seller');
      case 'onb':
        return t.send('seller_menu', M.sellerMenu(t.lang, ctx.seller.shopCode), ctx.seller.shopId).done('3.onb_already_seller');
      default:
        return t.todo('WP-09', `seller ${id.domain}`).done('3.seller');
    }
  }

  if (persona === 'customer') {
    t.valid();
    t.next.activePersona = 'customer';
    switch (id.domain) {
      case 'prd':
      case 'shop':
        if (ctx.target) return openTarget(t, ctx.target, null);
        return t.send('stale_tap', M.staleTap(t.lang)).done('3.customer_stale');
      case 'var':
      case 'qty':
      case 'cart':
        return t.todo('WP-11', `customer ${id.domain}:${id.action}`).done('3.customer');
      case 'pay':
        return t.todo('WP-14', `pay:${id.action}`).done('3.customer');
      case 'ord':
        return t.todo('WP-10', `ord:${id.action}`).done('3.customer');
      case 'rate':
        return t.todo('Stage 2', 'ratings').done('3.customer');
      default:
        return t.send('stale_tap', M.staleTap(t.lang)).done('3.customer_stale');
    }
  }

  // persona 'any': nav:* and ord:view.
  t.valid();
  if (id.domain === 'ord') return t.todo('WP-10', 'ord:view').done('3.any');
  if (id.domain !== 'nav') return t.send('stale_tap', M.staleTap(t.lang)).done('3.any_stale');
  const asSeller = Boolean(ctx.seller) && t.next.activePersona === 'seller';
  const navCommand: GlobalCommand | null =
    id.action === 'menu' ? 'menu' : id.action === 'help' ? 'help' : id.action === 'cancel' ? 'cancel' : id.action === 'human' ? 'human' : id.action === 'orders' ? 'my_orders' : id.action === 'lang' ? 'language' : null;
  if (!navCommand) return t.send('stale_tap', M.staleTap(t.lang)).done('3.nav_unknown');
  if (!ctx.seller && isOnboarding(t.next) && t.next.activePersona === 'seller') return onboardingCommand(t, navCommand) ?? t.todo('WP-06', `onboarding nav:${id.action}`).done('3.nav_onboarding');
  return asSeller ? sellerCommand(t, navCommand) : customerCommand(t, navCommand);
}

// -------------------------------------------------------------------------------------------- targets

function openTarget(t: Turn, target: ResolvedTarget, token: DeepLinkToken | null): RouteResult {
  const { ctx } = t;
  t.valid();
  t.next.activePersona = 'customer';
  if (token && !t.next.entryPoint) t.next.entryPoint = 'status_link';
  switch (target.kind) {
    case 'product': {
      const event: CustomerEvent = token ? 'deep_link' : t.next.customerState === 'CART' ? 'add_more_product' : 'open_product';
      t.customer(event);
      const cc = clearStep(t.next.customerCtx);
      cc.shop_id = target.shop.id;
      cc.product_id = target.product.id;
      cc.product_ref = { shop: target.shop.shortCode, product: target.product.code };
      cc.shop_at = ctx.now.toISOString();
      if (target.src) cc.src = target.src; // TODO(WP-18): status_posts.clicks_inbound += 1; carts.source_status_post_id (§8.1 step 4)
      t.next.customerCtx = cc;
      t.next.currentShopId = target.shop.id;
      const preview = ctx.seller?.shopId === target.shop.id; // §8.2 "a seller tapping a link to their own product"
      // TODO(WP-11): full product card - image header (WP-08 media) + variant / quantity buttons.
      return t.send('product_card', M.productCard(t.lang, target.shop, target.product, { preview }), target.shop.id).done(token ? '6.deep_link_product' : '3.prd_view');
    }
    case 'shop': {
      t.next.currentShopId = target.shop.id;
      t.next.customerCtx.shop_id = target.shop.id;
      t.next.customerCtx.shop_at = ctx.now.toISOString();
      if (target.src) t.next.customerCtx.src = target.src;
      return t.send('shop_browse', M.shopBrowse(t.lang, target.shop, target.page, target.items, target.total), target.shop.id).done(token ? '6.deep_link_shop' : '3.shop_browse');
    }
    case 'shop_paused':
      // TODO(Stage 2): [Notify me] marketing opt-in (§8.1 step 2).
      return t.send('shop_paused', M.shopPaused(t.lang, target.shop), target.shop.id).done('6.shop_paused');
    case 'shop_unavailable':
      return t.send('shop_unavailable', M.shopUnavailable(t.lang)).done('6.shop_unavailable');
    case 'unknown_shop':
      return t.send('which_shop', M.whichShop(t.lang)).log('info', 'conversation.unknown_shop_code', { code: target.code }).done('6.unknown_shop');
  }
}

function routeReserved(t: Turn, token: DeepLinkToken): RouteResult {
  t.valid();
  switch (token.reserved) {
    case 'SELL':
      return startShop(t);
    case 'HELP':
      return t.send('help', M.help(t.lang)).done('6.reserved_help');
    case 'STOP':
      if (t.ctx.seller) return sellerCommand(t, 'menu');
      return customerCommand(t, 'stop');
    default: // MENU, KT
      return t.ctx.seller && t.next.activePersona === 'seller' ? sellerCommand(t, 'menu') : customerCommand(t, 'menu');
  }
}

// ------------------------------------------------------------------------------------------- customer

function customerMenuOrWelcome(t: Turn): void {
  const shop = recentShop(t);
  if (shop) t.send('menu', M.customerMenu(t.lang, shop));
  else t.send('welcome', M.welcome(t.lang));
}

function customerCommand(t: Turn, command: GlobalCommand): RouteResult {
  const { ctx } = t;
  t.valid();
  switch (command) {
    case 'menu':
    case 'start':
      // First contact or no shop yet: the welcome (menu buttons + "which shop"); else the §8.5 c.menu list.
      if (ctx.firstContact || !recentShop(t)) t.send('welcome', M.welcome(t.lang));
      else t.send('menu', M.customerMenu(t.lang, recentShop(t)));
      return t.done('9.menu');
    case 'help':
      return t.send('help', M.help(t.lang)).done('9.help');
    case 'cancel':
      // §8.9 hard reset: persona state -> IDLE, step context cleared; carts, orders and products are kept.
      t.customer('cancel');
      t.next.customerCtx = clearStep(t.next.customerCtx);
      customerMenuOrWelcome(t);
      return t.done('9.cancel');
    case 'stop':
      t.effects.push({ type: 'opt_out' });
      return t.send('stop_confirm', M.stopConfirm(t.lang)).done('9.stop');
    case 'human': {
      const shop = recentShop(t);
      if (shop && ctx.currentShopOwnerWaId) {
        return t.send('handoff', M.handoff(t.lang, shop, ctx.currentShopOwnerWaId, t.next.customerCtx.order_code ?? null), shop.id).done('9.human');
      }
      return t.send('which_shop', M.whichShop(t.lang)).done('9.human_no_shop');
    }
    case 'my_orders':
      return t.todo('WP-10', 'my orders').done('9.my_orders');
    case 'language':
      return t.todo('G2 (Pidgin copy)', 'language switch').done('9.language');
    case 'start_shop':
      return startShop(t);
  }
}

function routeCustomer(t: Turn, ev: InboundEvent, command: GlobalCommand | null): RouteResult {
  const { ctx } = t;
  const state = t.next.customerState;
  // §8.6: commands match before state handlers, except a number typed in CHOOSING_QTY (digits are never commands).
  if (command) return customerCommand(t, command);

  if (ev.kind === 'image') {
    // §8.9: "Customer sends a photo" - Stage 1 answer. Stage 3: visual search.
    t.valid();
    return t.send('photo_received', M.photoReceived(t.lang, Boolean(recentShop(t) && ctx.currentShopOwnerWaId))).done('10.photo');
  }
  if (ev.kind === 'unsupported') {
    return t.send('unsupported_media', M.unsupportedMedia(t.lang)).done('10.unsupported');
  }
  if (ev.kind !== 'text') return t.send('stale_tap', M.staleTap(t.lang)).done('10.other');

  // A bare shop code ("AMK") in IDLE opens the shop (§7.4 IDLE expected input).
  if (ev.shopCode && ctx.target && (state === 'IDLE' || state === 'AWAITING_CONFIRMATION' || state === 'AWAITING_PAYMENT')) {
    return openTarget(t, ctx.target, null);
  }

  switch (state) {
    case 'IDLE': {
      // §7.4 IDLE "On anything else: menu (§8.6)"; first contact / no shop -> the welcome (§8.1 line 2618).
      t.next.unknownInputStreak += 1;
      customerMenuOrWelcome(t);
      return t.done(ctx.firstContact ? '10.hello' : '10.idle');
    }
    case 'VIEWING_PRODUCT': {
      // §7.4: "re-show product card once, then menu".
      const streak = t.next.unknownInputStreak;
      t.next.unknownInputStreak = streak + 1;
      if (streak === 0 && ctx.viewing) {
        return t.send('product_card', M.productCard(t.lang, ctx.viewing.shop, ctx.viewing.product, { preview: ctx.seller?.shopId === ctx.viewing.shop.id }), ctx.viewing.shop.id).done('10.viewing_reshow');
      }
      customerMenuOrWelcome(t);
      return t.done('10.viewing_menu');
    }
    case 'CHOOSING_QTY':
      if (/^\s*\d{1,3}\s*$/.test(ev.text)) return t.valid().todo('WP-11', 'typed quantity').done('10.qty');
      return unknownLadder(t, 'WP-11');
    default:
      return unknownLadder(t, state === 'CHECKOUT_FORM' ? 'WP-12' : 'WP-11');
  }
}

/** §8.9 unknown free text in a stateful step: 1st hint, 2nd menu, 3rd offer a person. The step prompt is `wp`'s. */
function unknownLadder(t: Turn, wp: string): RouteResult {
  const streak = t.next.unknownInputStreak + 1;
  t.next.unknownInputStreak = streak;
  t.effects.push({ type: 'todo', wp, feature: `re-prompt ${t.next.customerState}` });
  if (streak === 1) return t.send('unknown_hint', M.unknownHint(t.lang)).done('10.unknown_1');
  if (streak === 2) {
    customerMenuOrWelcome(t);
    return t.done('10.unknown_2');
  }
  return t.send('offer_person', M.offerPerson(t.lang)).done('10.unknown_3');
}

// -------------------------------------------------------------------------------------------- seller

function startShop(t: Turn): RouteResult {
  const { ctx } = t;
  t.valid();
  if (ctx.seller) {
    t.next.activePersona = 'seller';
    if (t.next.sellerState === null) t.next.sellerState = 'IDLE';
    return t.send('seller_menu', M.sellerMenu(t.lang, ctx.seller.shopCode), ctx.seller.shopId).done('start_shop.already_seller');
  }
  if (!isOnboarding(t.next)) {
    // TODO(WP-06): kill switch `pause_new_seller_onboarding`; the rest of onboarding (name, category, PIN).
    if (!t.seller('start_onboarding')) return t.send('stale_tap', M.staleTap(t.lang)).done('start_shop.rejected');
  }
  t.next.activePersona = 'seller';
  return t.send('seller_welcome', M.sellerWelcome(t.lang)).done('start_shop.welcome');
}

function onboardingCommand(t: Turn, command: GlobalCommand): RouteResult | null {
  switch (command) {
    case 'cancel':
      t.seller('cancel'); // abandon onboarding. GATE: IDEA-WP-04-7
      t.next.activePersona = 'customer';
      customerMenuOrWelcome(t);
      return t.done('onboarding.cancel');
    case 'help':
      return t.send('help', M.help(t.lang)).done('onboarding.help');
    case 'menu':
    case 'start':
    case 'start_shop':
      // repeat the current step's prompt (§8.9). ONBOARDING_PIN's prompt is the PIN Flow: WP-06.
      if (t.next.sellerState === 'ONBOARDING_NAME') return t.send('seller_welcome', M.sellerWelcome(t.lang)).done('onboarding.reprompt');
      return t.todo('WP-06', 'PIN Flow re-send').done('onboarding.reprompt');
    default:
      return null;
  }
}

function routeOnboarding(t: Turn, ev: InboundEvent, command: GlobalCommand | null): RouteResult {
  if (command) {
    const r = onboardingCommand(t, command);
    if (r) return r;
  }
  t.valid();
  return t.todo('WP-06', `onboarding step ${t.next.sellerState} (${ev.kind})`).done('onboarding.step');
}

function routeOnboardingTap(t: Turn, id: ParsedId): RouteResult {
  t.valid();
  return t.todo('WP-06', `onboarding tap ${id.domain}:${id.action}`).done('onboarding.tap');
}

function sellerCommand(t: Turn, command: GlobalCommand): RouteResult {
  const seller = t.ctx.seller!;
  t.valid();
  switch (command) {
    case 'menu':
    case 'start':
    case 'start_shop':
      return t.send('seller_menu', M.sellerMenu(t.lang, seller.shopCode), seller.shopId).done('9.seller_menu');
    case 'help':
      return t.send('help', M.help(t.lang)).done('9.seller_help');
    case 'cancel':
      // §8.9 hard reset: seller state -> IDLE, the product draft / edit target is cleared.
      if (t.next.sellerState !== 'IDLE') t.seller('cancel');
      t.next.sellerState = 'IDLE';
      delete t.next.sellerCtx.draft;
      delete t.next.sellerCtx.editing_product_id;
      return t.send('seller_menu', M.sellerMenu(t.lang, seller.shopCode), seller.shopId).done('9.seller_cancel');
    case 'human':
      return t.todo('WP-17', 'seller support ticket').done('9.seller_human');
    case 'my_orders':
      return t.todo('WP-18', 'orders today').done('9.seller_orders');
    default:
      return t.todo('WP-09', `seller command ${command}`).done('9.seller_other');
  }
}

function routeSeller(t: Turn, ev: InboundEvent, command: GlobalCommand | null): RouteResult {
  const seller = t.ctx.seller!;
  if (command) return sellerCommand(t, command);
  if (ev.kind === 'text' && ev.sellerCommand) return t.valid().todo('WP-09', `seller command (${ev.sellerCommand})`).done('7.seller_command');
  switch (t.next.sellerState) {
    case 'IDLE':
      if (ev.kind === 'image') return t.valid().todo('WP-07', 'product entry from a photo').done('7.seller_photo');
      if (ev.kind === 'unsupported') return t.send('unsupported_media', M.unsupportedMedia(t.lang)).done('7.seller_unsupported');
      t.next.unknownInputStreak += 1;
      return t.send('seller_menu', M.sellerMenu(t.lang, seller.shopCode), seller.shopId).done('10.seller_idle');
    default:
      // ADDING_PRODUCT / CONFIRMING_PRODUCT / EDITING_PRODUCT
      return t.valid().todo('WP-07', `seller state ${t.next.sellerState}`).done('10.seller_step');
  }
}
