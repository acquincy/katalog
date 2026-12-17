/**
 * Conversation state machines as data - KATALOG.md §7.4 (lines 2325-2377), state names = naming contract §0.9,
 * §8.9 (idle timeout, hard reset), §13.6 rule 7 (pure `transition(state, event) -> state | Rejected`).
 *
 * The tables below are the spec diagrams edge-for-edge, plus three spec rules that apply to many states at
 * once (each marked with its source):
 *  - `deep_link` / `open_product`: a deep link or a product picked from a list opens the product from ANY customer state - AWAITING_* are non-blocking and
 *    "the state follows the newest browsing intent" (line 2359), and §8.2 rule 6 routes every token to the
 *    customer persona.
 *  - `cancel`: "cancel from any state ... sets the persona state to IDLE" (§8.9 hard reset, line 2921).
 *  - seller onboarding `cancel` abandons onboarding (back to no seller state): an onboarding seller has no
 *    shop to be IDLE in. GATE: IDEA-WP-04-7
 * Any (state, event) pair not listed is Rejected - the router never invents a transition.
 */
import type { CustomerState, SellerState } from '@katalog/platform';

export type { CustomerState, SellerState };

export const CUSTOMER_STATES: readonly CustomerState[] = [
  'IDLE',
  'VIEWING_PRODUCT',
  'CHOOSING_VARIANT',
  'CHOOSING_QTY',
  'CART',
  'CHECKOUT_FORM',
  'AWAITING_CONFIRMATION',
  'AWAITING_PAYMENT',
];
export const SELLER_STATES: readonly SellerState[] = ['ONBOARDING_NAME', 'ONBOARDING_PIN', 'IDLE', 'ADDING_PRODUCT', 'CONFIRMING_PRODUCT', 'EDITING_PRODUCT'];

export type CustomerEvent =
  | 'open_product' // deep link [AMK-P12] / product picked from list (prd:view)
  | 'deep_link' // a deep-link token from any state (line 2359)
  | 'choose_size' // "Choose size" (> 3 variants)
  | 'pick_variant' // variant button (<= 3) / single-variant "Buy" / list row
  | 'set_qty' // qty button or typed number
  | 'add_more_product' // CART -> Add more -> product picked
  | 'checkout' // order draft + Flow sent
  | 'flow_submitted' // order pending_confirmation
  | 'flow_abandoned' // Flow closed without submit + any message
  | 'order_confirmed' // order confirmed + VA sent
  | 'order_closed' // declined / expired / cancelled / paid
  | 'cancel'
  | 'idle_timeout';

export type SellerEvent =
  | 'start_onboarding' // "Start shop" / [SELL]
  | 'name_accepted' // slug + short code reserved
  | 'pin_set' // PIN set via Flow (twice, matching)
  | 'add_product' // photo received / "add product"
  | 'caption_parsed' // caption parsed (or guided Qs answered)
  | 'product_saved' // Save
  | 'edit' // Edit
  | 'field_updated'
  | 'edit_product' // "edit P12"
  | 'done'
  | 'cancel';

type Edge<S, E> = readonly [from: S | '*', event: E, to: S];

/** §7.4 customer diagram (lines 2327-2346). */
export const CUSTOMER_TRANSITIONS: ReadonlyArray<Edge<CustomerState, CustomerEvent>> = [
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
  // line 2359 + §8.2 rule 6: a deep link (or a product picked from a list) from any state opens the product
  ['*', 'deep_link', 'VIEWING_PRODUCT'],
  ['*', 'open_product', 'VIEWING_PRODUCT'],
  // §8.9 hard reset (CART: "cancel (cart kept 48h)", line 2345)
  ['*', 'cancel', 'IDLE'],
];

/** States whose step context expires after 30 min idle (§7.4 lines 2342-2344, §8.9 line 2911). */
export const CUSTOMER_IDLE_TIMEOUT_STATES: ReadonlySet<CustomerState> = new Set<CustomerState>(['VIEWING_PRODUCT', 'CHOOSING_VARIANT', 'CHOOSING_QTY']);
export const IDLE_TIMEOUT_MS = 30 * 60_000;

/** §7.4 seller diagram (lines 2363-2375). `null` = no seller state (not a seller, or onboarding abandoned). */
export const SELLER_TRANSITIONS: ReadonlyArray<Edge<SellerState | null, SellerEvent>> = [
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
  // §8.9 hard reset for the product-entry states
  ['ADDING_PRODUCT', 'cancel', 'IDLE'],
  ['IDLE', 'cancel', 'IDLE'],
  // onboarding cancel = abandon onboarding. GATE: IDEA-WP-04-7
  ['ONBOARDING_NAME', 'cancel', null],
  ['ONBOARDING_PIN', 'cancel', null],
];

export interface Rejected<S, E> {
  rejected: true;
  state: S;
  event: E;
}
export type TransitionResult<S, E> = { rejected: false; state: S } | Rejected<S, E>;

function run<S, E>(table: ReadonlyArray<Edge<S, E>>, state: S, event: E): TransitionResult<S, E> {
  const exact = table.find(([from, ev]) => from === state && ev === event);
  const edge = exact ?? table.find(([from, ev]) => from === '*' && ev === event);
  return edge ? { rejected: false, state: edge[2] } : { rejected: true, state, event };
}

/** Pure customer transition (§13.6 rule 7). */
export function customerTransition(state: CustomerState, event: CustomerEvent): TransitionResult<CustomerState, CustomerEvent> {
  return run(CUSTOMER_TRANSITIONS, state, event);
}

/** Pure seller transition (§13.6 rule 7). `null` = the conversation has no seller state. */
export function sellerTransition(state: SellerState | null, event: SellerEvent): TransitionResult<SellerState | null, SellerEvent> {
  return run(SELLER_TRANSITIONS, state, event);
}

export const isCustomerState = (s: unknown): s is CustomerState => typeof s === 'string' && (CUSTOMER_STATES as readonly string[]).includes(s);
export const isSellerState = (s: unknown): s is SellerState => typeof s === 'string' && (SELLER_STATES as readonly string[]).includes(s);
