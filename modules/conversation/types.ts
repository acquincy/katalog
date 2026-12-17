/**
 * Types shared by the pure router and its I/O runner - KATALOG.md §7.2 `conversations`, §7.4, §8.2, §13.6 rule 7
 * ("Effects (`SendMessage`, `EmitEvent`, ...) are data, executed by a runner inside the same transaction").
 */
import type { CustomerState, JsonValue, Persona, SellerState } from '@katalog/platform';
import type { OutboundPayload } from '@katalog/notify';
import type { ProductListItem, ProductSummary, ShopSummary } from '@katalog/catalog';
import type { DeepLinkToken } from './deeplink.js';
import type { ParsedId } from './ids.js';
import type { GlobalCommand, SellerCommandKind } from './commands.js';

/** `conversations.customer_ctx` (§7.2: {"shop_id","product_id","variant_id","cart_id","order_code"} + router keys). */
export interface CustomerCtx {
  shop_id?: string;
  product_id?: string;
  /** product code + shop code of the product being viewed, for re-showing the card. */
  product_ref?: { shop: string; product: string };
  variant_id?: string;
  qty?: number;
  cart_id?: string;
  order_code?: string;
  /** Pending orders while browsing on (§7.4 line 2359). */
  open_orders?: string[];
  /** Status-post attribution from the token (`.7Q`, §8.1 step 4). */
  src?: string;
  /** When current_shop_id was last set (§8.1 "a current_shop_id from the last 7 days"). ISO. */
  shop_at?: string;
  /** §8.2 rule 2: last "You turned off messages" notice (at most once a day). ISO. */
  opt_out_notice_at?: string;
  [k: string]: JsonValue | undefined;
}

/** `conversations.seller_ctx` (§7.2: {"draft":{...}, "editing_product_id":..} + router keys). */
export interface SellerCtx {
  draft?: JsonValue;
  editing_product_id?: string;
  /** §8.2 rule 8 "ask once ... then remember it": set when the seller picked a mode. GATE: IDEA-WP-04-8 */
  persona_chosen?: boolean;
  [k: string]: JsonValue | undefined;
}

/** The router's view of one `conversations` row. */
export interface ConvoState {
  activePersona: Persona;
  customerState: CustomerState;
  customerCtx: CustomerCtx;
  sellerState: SellerState | null;
  sellerCtx: SellerCtx;
  currentShopId: string | null;
  language: string;
  unknownInputStreak: number;
  lastInboundAt: Date | null;
  entryPoint: string | null;
}

/** What one inbound message is, after pure classification (§8.2 order of checks). */
export type InboundEvent =
  | { kind: 'tap'; rawId: string; parsed: ParsedId | null; title?: string }
  | { kind: 'flow'; token: string | null }
  | { kind: 'native_order' }
  | { kind: 'text'; text: string; token: DeepLinkToken | null; command: GlobalCommand | null; sellerCommand: SellerCommandKind | null; shopCode: string | null }
  | { kind: 'image'; caption: string | null; token: DeepLinkToken | null }
  | { kind: 'unsupported'; type: string }
  | { kind: 'reaction' };

/** Lookups the runner resolves before routing (the router itself does no I/O). */
export type ResolvedTarget =
  | { kind: 'product'; shop: ShopSummary; product: ProductSummary; src?: string }
  | { kind: 'shop'; shop: ShopSummary; page: number; items: ProductListItem[]; total: number; src?: string }
  | { kind: 'shop_paused'; shop: ShopSummary }
  | { kind: 'shop_unavailable'; shop: ShopSummary }
  | { kind: 'unknown_shop'; code: string };

export interface SellerInfo {
  id: string;
  shopId: string;
  shopCode: string;
  shopName: string;
}

export interface RouteContext {
  /** Database time inside the transaction (§13.6 rule 10). */
  now: Date;
  /** First message ever on this conversation row. */
  firstContact: boolean;
  customer: { id: string; optedOutAt: Date | null } | null;
  seller: SellerInfo | null;
  /** The shop in `current_shop_id`, if still set and recent. */
  currentShop: ShopSummary | null;
  currentShopOwnerWaId: string | null;
  /** Resolution of the deep link / prd:view / shop:* reference in this message. */
  target: ResolvedTarget | null;
  /** The product being viewed (for re-showing the card in VIEWING_PRODUCT). */
  viewing: { shop: ShopSummary; product: ProductSummary } | null;
}

/** Effects - data, executed by the runner in the conversation's transaction (§13.6 rule 7). */
export type Effect =
  | {
      type: 'send';
      /** outbound_messages.intent; also the idempotency suffix `<wamid>:<intent>` (§7.6). */
      intent: string;
      payload: OutboundPayload;
      shopId?: string | null;
      critical?: boolean;
    }
  | { type: 'opt_out' }
  | { type: 'opt_in' }
  /** Behaviour owned by a later work package: logged (and answered with `common.coming_soon`). */
  | { type: 'todo'; wp: string; feature: string }
  | { type: 'log'; level: 'info' | 'warn'; evt: string; data?: Record<string, unknown> };

export interface RouteResult {
  next: ConvoState;
  effects: Effect[];
  /** For logs/metrics: which §8.2 rule matched. */
  rule: string;
}
