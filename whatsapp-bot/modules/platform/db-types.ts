/**
 * Kysely table types for the §7.2 DDL (db/migrations/0001_init.sql).
 *
 * Hand-written to mirror the DDL exactly - names follow the naming contract (§0.9) and must not drift.
 * When a migration changes a table, update this file in the same change.
 *
 * Conventions:
 *  - bigint (`*_kobo`, identity ids) are parsed to JS number with a safe-integer check (db.ts); use
 *    `kobo()` from money.ts to brand amounts.
 *  - jsonb columns are written as JSON strings (use `toJsonb()` from db.ts) and read as parsed values.
 *    This avoids the `pg` driver serialising JS arrays as Postgres arrays.
 *  - Columns with a DEFAULT are `Generated<>`; GENERATED ALWAYS columns are `GeneratedAlways<>`.
 */
import type { ColumnType, Generated, GeneratedAlways } from 'kysely';

export type Timestamp = ColumnType<Date, Date | string, Date | string>;
export type JsonValue = string | number | boolean | null | JsonValue[] | { [k: string]: JsonValue };
/** jsonb: read as parsed JSON, written as a JSON string (see toJsonb). */
export type Jsonb<T = JsonValue> = ColumnType<T, string, string>;

// ---------- enums (§7.2 section 0) ----------
export type DeploymentModel = 'A_shared_number' | 'B_own_number';
export type ShopStatus = 'onboarding' | 'active' | 'paused' | 'suspended' | 'dormant' | 'closed';
export type ProductStatus = 'draft' | 'active' | 'out_of_stock' | 'archived' | 'policy_hold';
export type OrderStatus =
  | 'draft'
  | 'pending_confirmation'
  | 'confirmed'
  | 'awaiting_payment'
  | 'paid'
  | 'out_for_delivery'
  | 'delivered'
  | 'declined'
  | 'expired'
  | 'cancelled'
  | 'refunded';
export type PaymentStatus = 'pending' | 'successful' | 'failed' | 'reversed';
export type ReservationStatus = 'active' | 'consumed' | 'released' | 'expired';
export type CartStatus = 'active' | 'checked_out' | 'abandoned';
export type CustomerState =
  | 'IDLE'
  | 'VIEWING_PRODUCT'
  | 'CHOOSING_VARIANT'
  | 'CHOOSING_QTY'
  | 'CART'
  | 'CHECKOUT_FORM'
  | 'AWAITING_CONFIRMATION'
  | 'AWAITING_PAYMENT';
export type SellerState = 'ONBOARDING_NAME' | 'ONBOARDING_PIN' | 'IDLE' | 'ADDING_PRODUCT' | 'CONFIRMING_PRODUCT' | 'EDITING_PRODUCT';
export type Persona = 'customer' | 'seller';
export type TemplateCategory = 'UTILITY' | 'MARKETING' | 'AUTHENTICATION';

/** Outbox event types - equals the naming contract list and the events.type CHECK (§7.2 note). */
export const OUTBOX_EVENT_TYPES = [
  'order.created',
  'order.confirmed',
  'order.declined',
  'order.expired',
  'payment.received',
  'order.delivered',
  'product.created',
  'product.updated',
  'inventory.low',
] as const;
export type OutboxEventType = (typeof OUTBOX_EVENT_TYPES)[number];

export interface DeliveryOption {
  id: string;
  label: string;
  fee_kobo: number;
}

// ---------- 1. shops & sellers ----------
export interface ShopsTable {
  id: Generated<string>;
  slug: string;
  short_code: string;
  name: string;
  status: Generated<ShopStatus>;
  deployment_model: Generated<DeploymentModel>;
  wa_phone_number_id: string | null;
  waba_id: string | null;
  category: string;
  policy_tier: Generated<'standard' | 'restricted' | 'blocked'>;
  delivery_options: ColumnType<DeliveryOption[], string | undefined, string>;
  confirm_sla_minutes: Generated<number>;
  payment_provider: Generated<string>;
  provider_subaccount: string | null;
  next_product_seq: Generated<number>;
  quality_score: ColumnType<string, string | number | undefined, string | number>; // numeric(5,2)
  language: Generated<string>;
  plan: Generated<'starter' | 'growth' | 'pro'>;
  fee_bearer: Generated<'seller' | 'customer'>;
  away_until: Timestamp | null;
  feature_flags: ColumnType<Record<string, boolean>, string | undefined, string>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface SellersTable {
  id: Generated<string>;
  shop_id: string;
  wa_id: string;
  bsuid: string | null;
  display_name: string | null;
  role: Generated<'owner' | 'staff' | 'recovery'>;
  pin_hash: string | null;
  pin_failed_count: Generated<number>;
  pin_locked_until: Timestamp | null;
  status: Generated<'active' | 'removed'>;
  created_at: Generated<Timestamp>;
}

// ---------- 2. catalogue ----------
export interface ProductsTable {
  id: Generated<string>;
  shop_id: string;
  code: string;
  name: string;
  description: string | null;
  base_price_kobo: number;
  status: Generated<ProductStatus>;
  policy_flags: ColumnType<string[], string[] | undefined, string[]>;
  source_caption: string | null;
  meta_retailer_id: string | null;
  search: GeneratedAlways<string>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface VariantsTable {
  id: Generated<string>;
  shop_id: string;
  product_id: string;
  code: string;
  label: string;
  options: ColumnType<Record<string, string>, string | undefined, string>;
  price_kobo: number | null;
  track_inventory: Generated<boolean>;
  stock_on_hand: Generated<number>;
  available: Generated<number>;
  position: Generated<number>;
  is_active: Generated<boolean>;
  updated_at: Generated<Timestamp>;
}

export interface ProductImagesTable {
  id: Generated<string>;
  shop_id: string;
  product_id: string | null;
  storage_key: string;
  sha256: string;
  width: number | null;
  height: number | null;
  bytes: number | null;
  source_wa_media_id: string | null;
  wa_media_id: string | null;
  wa_media_phone_id: string | null;
  wa_media_expires_at: Timestamp | null;
  position: Generated<number>;
  created_at: Generated<Timestamp>;
}

// ---------- 3. customers (global) ----------
export interface CustomersTable {
  id: Generated<string>;
  wa_id: string | null;
  bsuid: string | null;
  profile_name: string | null;
  saved_name: string | null;
  saved_phone: string | null;
  saved_area: string | null;
  saved_address: string | null;
  language: Generated<string>;
  opted_out_at: Timestamp | null;
  opted_out_shop_ids: ColumnType<string[], string[] | undefined, string[]>;
  created_at: Generated<Timestamp>;
  last_seen_at: Timestamp | null;
}

// ---------- 4. carts & orders ----------
export interface CartsTable {
  id: Generated<string>;
  shop_id: string;
  customer_id: string;
  status: Generated<CartStatus>;
  source_status_post_id: string | null;
  expires_at: Generated<Timestamp>;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface CartItemsTable {
  id: Generated<string>;
  shop_id: string;
  cart_id: string;
  variant_id: string;
  qty: number;
  unit_price_kobo: number;
  added_at: Generated<Timestamp>;
}

export interface OrdersTable {
  id: Generated<string>;
  shop_id: string;
  code: string;
  customer_id: string;
  cart_id: string | null;
  status: Generated<OrderStatus>;
  version: Generated<number>;
  currency: Generated<string>;
  subtotal_kobo: number;
  delivery_fee_kobo: Generated<number>;
  total_kobo: GeneratedAlways<number>;
  customer_name: string | null;
  customer_phone: string | null;
  delivery_area: string | null;
  delivery_address: string | null;
  customer_note: string | null;
  source_status_post_id: string | null;
  idempotency_key: string;
  decline_reason: string | null;
  flags: ColumnType<string[], string[] | undefined, string[]>;
  confirm_deadline_at: Timestamp | null;
  payment_deadline_at: Timestamp | null;
  confirmed_at: Timestamp | null;
  paid_at: Timestamp | null;
  delivered_at: Timestamp | null;
  closed_at: Timestamp | null;
  created_at: Generated<Timestamp>;
  updated_at: Generated<Timestamp>;
}

export interface OrderItemsTable {
  id: Generated<string>;
  shop_id: string;
  order_id: string;
  product_id: string;
  variant_id: string;
  product_code: string;
  name_snapshot: string;
  variant_label: string;
  image_key: string | null;
  unit_price_kobo: number;
  qty: number;
  line_total_kobo: GeneratedAlways<number>;
}

export interface InventoryReservationsTable {
  id: Generated<string>;
  shop_id: string;
  variant_id: string;
  order_id: string;
  qty: number;
  status: Generated<ReservationStatus>;
  expires_at: Timestamp;
  created_at: Generated<Timestamp>;
  closed_at: Timestamp | null;
}

// ---------- 5. money ----------
export interface VirtualAccountsTable {
  id: Generated<string>;
  shop_id: string;
  order_id: string;
  provider: string;
  provider_ref: string;
  account_number: string;
  bank_name: string;
  account_name: string;
  amount_kobo: number;
  status: Generated<'active' | 'paid' | 'expired' | 'closed'>;
  expires_at: Timestamp;
  created_at: Generated<Timestamp>;
}

export interface PaymentsTable {
  id: Generated<string>;
  shop_id: string;
  order_id: string | null;
  virtual_account_id: string | null;
  provider: string;
  provider_reference: string;
  status: Generated<PaymentStatus>;
  amount_expected_kobo: number | null;
  amount_received_kobo: number;
  fee_kobo: Generated<number>;
  is_partial: Generated<boolean>;
  is_overpayment: Generated<boolean>;
  payer_name: string | null;
  payer_bank: string | null;
  raw: Jsonb;
  received_at: Timestamp;
  verified_at: Timestamp | null;
  created_at: Generated<Timestamp>;
}

export interface PayoutsTable {
  id: Generated<string>;
  shop_id: string;
  payment_id: string | null;
  provider: string;
  provider_settlement_ref: string | null;
  gross_kobo: number;
  katalog_fee_kobo: Generated<number>;
  provider_fee_kobo: Generated<number>;
  net_kobo: number;
  status: Generated<'pending' | 'settled' | 'failed'>;
  settled_at: Timestamp | null;
  created_at: Generated<Timestamp>;
}

// ---------- 6. messaging (global) ----------
export interface ConversationsTable {
  id: Generated<string>;
  phone_number_id: string;
  wa_id: string | null;
  bsuid: string | null;
  active_persona: Generated<Persona>;
  customer_state: Generated<CustomerState>;
  customer_ctx: ColumnType<Record<string, JsonValue>, string | undefined, string>;
  seller_state: SellerState | null;
  seller_ctx: ColumnType<Record<string, JsonValue>, string | undefined, string>;
  current_shop_id: string | null;
  language: Generated<string>;
  last_inbound_at: Timestamp | null;
  window_expires_at: Timestamp | null;
  entry_point: string | null;
  unknown_input_streak: Generated<number>;
  human_takeover_until: Timestamp | null;
  version: Generated<number>;
  updated_at: Generated<Timestamp>;
}

export type InboundStatus = 'received' | 'processing' | 'done' | 'dead' | 'stale' | 'ignored';
export interface InboundMessagesTable {
  id: Generated<string>;
  wa_message_id: string;
  phone_number_id: string;
  from_wa_id: string | null;
  from_bsuid: string | null;
  type: string;
  payload: Jsonb;
  context_wamid: string | null;
  wa_timestamp: Timestamp;
  status: Generated<InboundStatus>;
  attempts: Generated<number>;
  error: string | null;
  received_at: Generated<Timestamp>;
  processed_at: Timestamp | null;
}

export type OutboundStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'played' | 'failed' | 'deferred' | 'dropped';
export interface OutboundMessagesTable {
  id: Generated<string>;
  shop_id: string | null;
  phone_number_id: string;
  to_wa_id: string | null;
  to_bsuid: string | null;
  intent: string;
  mode: 'session' | 'template';
  template_name: string | null;
  idempotency_key: string;
  payload: Jsonb;
  wa_message_id: string | null;
  status: Generated<OutboundStatus>;
  status_rank: Generated<number>;
  pricing_category: string | null;
  billable: boolean | null;
  error_code: number | null;
  trace_id: string | null;
  attempts: Generated<number>;
  created_at: Generated<Timestamp>;
  sent_at: Timestamp | null;
  delivered_at: Timestamp | null;
  read_at: Timestamp | null;
  failed_at: Timestamp | null;
}

export interface MessageTemplatesTable {
  id: Generated<string>;
  name: string;
  language: string;
  version: Generated<number>;
  category_requested: TemplateCategory;
  category_approved: TemplateCategory | null;
  status: Generated<string>;
  meta_template_id: string | null;
  waba_id: string;
  components: Jsonb;
  updated_at: Generated<Timestamp>;
}

export interface StatusPostsTable {
  id: Generated<string>;
  shop_id: string;
  product_id: string | null;
  src: string;
  image_key: string;
  caption: string;
  deep_link: string;
  phone_number_id: string;
  link_clicks: Generated<number>;
  clicks_inbound: Generated<number>;
  orders_count: Generated<number>;
  revenue_kobo: Generated<number>;
  created_at: Generated<Timestamp>;
}

// ---------- 7. events (outbox) & audit ----------
export interface EventsTable {
  id: GeneratedAlways<number>;
  event_id: Generated<string>;
  shop_id: string | null;
  type: OutboxEventType;
  aggregate_type: string;
  aggregate_id: string;
  payload: Jsonb;
  created_at: Generated<Timestamp>;
  published_at: Timestamp | null;
  attempts: Generated<number>;
}

export interface AuditLogTable {
  id: GeneratedAlways<number>;
  shop_id: string | null;
  actor_type: 'seller' | 'customer' | 'system' | 'staff' | 'provider';
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string;
  before: Jsonb | null;
  after: Jsonb | null;
  via: string | null;
  created_at: Generated<Timestamp>;
}

/** Migration bookkeeping (modules/platform/migrate.ts). Not part of the domain naming contract. */
export interface SchemaMigrationsTable {
  version: string;
  checksum: string;
  applied_at: Generated<Timestamp>;
}

export interface Database {
  shops: ShopsTable;
  sellers: SellersTable;
  products: ProductsTable;
  variants: VariantsTable;
  product_images: ProductImagesTable;
  customers: CustomersTable;
  carts: CartsTable;
  cart_items: CartItemsTable;
  orders: OrdersTable;
  order_items: OrderItemsTable;
  inventory_reservations: InventoryReservationsTable;
  virtual_accounts: VirtualAccountsTable;
  payments: PaymentsTable;
  payouts: PayoutsTable;
  conversations: ConversationsTable;
  inbound_messages: InboundMessagesTable;
  outbound_messages: OutboundMessagesTable;
  message_templates: MessageTemplatesTable;
  status_posts: StatusPostsTable;
  events: EventsTable;
  audit_log: AuditLogTable;
  schema_migrations: SchemaMigrationsTable;
}

/** Tenant tables (carry shop_id; RLS-protected). §7.2 "Row-level security". */
export const TENANT_TABLES = [
  'shops',
  'sellers',
  'products',
  'variants',
  'product_images',
  'carts',
  'cart_items',
  'orders',
  'order_items',
  'inventory_reservations',
  'payments',
  'virtual_accounts',
  'payouts',
  'status_posts',
] as const satisfies readonly (keyof Database)[];
