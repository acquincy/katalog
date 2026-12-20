-- 0001_init.sql - Katalog initial schema.
-- Source of truth: KATALOG.md §7.2 "Full DDL" (lines 1776-2230). The block between the
-- "BEGIN §7.2 VERBATIM" and "END §7.2 VERBATIM" markers is copied unchanged from the spec.
-- Forward-only (§13.8): never edit this file after it has been applied anywhere; add 0002_... instead.
--
-- ADAPTATIONS (all additive; none changes a table, column, type or constraint from §7.2):
--   A1. uuidv7() SQL function. §7.1: "Use uuidv7() on PostgreSQL 18+; on 16/17 the app generates it".
--       The §7.2 DDL uses DEFAULT uuidv7() everywhere, which does not exist on PG16/17 or PGlite (PG17).
--       We define public.uuidv7() (RFC 9562 v7: 48-bit ms timestamp + random) so the DEFAULTs work.
--       On PG18+ the built-in pg_catalog.uuidv7() is resolved first, so this function is unused there.
--       The app still generates ids in modules/platform/ids.ts for rows it inserts. GATE: IDEA-WP-01-2
--   A2. Roles katalog_app / katalog_system are created if missing (the §7.2 REVOKE and RLS text name
--       them, but no section creates them). Creation is skipped with a NOTICE when the migrating user
--       lacks CREATEROLE/superuser (managed Postgres). GATE: IDEA-WP-01-3
--   A3. Row-level security for every tenant table listed under §7.2 "Row-level security", using the
--       exact policy text given there for `orders` (§13.6 rule 8: "ships in the first migration").
--       `shops` has no shop_id column, so its policy keys on shops.id. GATE: IDEA-WP-01-3
--
-- SCOPE: the whole §7.2 DDL ships here (not only the WP-01 core tables) so later work packages add
-- behaviour, not tables, and the dev seed can include products. GATE: IDEA-WP-01-6

-- ============ A1. uuidv7() for PostgreSQL 16/17 and PGlite ============
CREATE OR REPLACE FUNCTION uuidv7() RETURNS uuid
LANGUAGE sql VOLATILE PARALLEL SAFE AS $$
  -- gen_random_uuid() gives a v4 uuid (variant bits already 10). Overwrite bytes 0-5 with the
  -- unix epoch in ms, then set version nibble 0100 -> 0111 (bits 52 and 53).
  SELECT encode(
    set_bit(
      set_bit(
        overlay(uuid_send(gen_random_uuid())
                placing substring(int8send(floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint) FROM 3)
                FROM 1 FOR 6),
        52, 1),
      53, 1),
    'hex')::uuid
$$;

-- ==================== BEGIN §7.2 VERBATIM ====================
-- ============ 0. extensions & enums ============
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;           -- fuzzy product search ("ankara gwn")

CREATE TYPE deployment_model   AS ENUM ('A_shared_number', 'B_own_number');
CREATE TYPE shop_status        AS ENUM ('onboarding', 'active', 'paused', 'suspended', 'dormant', 'closed');  -- dormant: §10.1
CREATE TYPE product_status     AS ENUM ('draft', 'active', 'out_of_stock', 'archived', 'policy_hold');
CREATE TYPE order_status       AS ENUM ('draft', 'pending_confirmation', 'confirmed', 'awaiting_payment',
                                        'paid', 'out_for_delivery', 'delivered',
                                        'declined', 'expired', 'cancelled', 'refunded');
CREATE TYPE payment_status     AS ENUM ('pending', 'successful', 'failed', 'reversed');
CREATE TYPE reservation_status AS ENUM ('active', 'consumed', 'released', 'expired');
CREATE TYPE cart_status        AS ENUM ('active', 'checked_out', 'abandoned');
CREATE TYPE customer_state     AS ENUM ('IDLE', 'VIEWING_PRODUCT', 'CHOOSING_VARIANT', 'CHOOSING_QTY',
                                        'CART', 'CHECKOUT_FORM', 'AWAITING_CONFIRMATION', 'AWAITING_PAYMENT');
CREATE TYPE seller_state       AS ENUM ('ONBOARDING_NAME', 'ONBOARDING_PIN', 'IDLE',
                                        'ADDING_PRODUCT', 'CONFIRMING_PRODUCT', 'EDITING_PRODUCT');
CREATE TYPE persona            AS ENUM ('customer', 'seller');
CREATE TYPE template_category  AS ENUM ('UTILITY', 'MARKETING', 'AUTHENTICATION');

-- ============ 1. shops & sellers ============
CREATE TABLE shops (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  slug                 citext NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),   -- amaka-styles
  short_code           text   NOT NULL UNIQUE CHECK (short_code ~ '^[A-Z][A-Z0-9]{1,5}$'), -- AMK
  name                 text   NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  status               shop_status NOT NULL DEFAULT 'onboarding',
  deployment_model     deployment_model NOT NULL DEFAULT 'A_shared_number',
  wa_phone_number_id   text,                 -- Katalog number serving this shop (A) or seller's own number (B)
  waba_id              text,                 -- Model B: seller's WABA
  category             text NOT NULL,        -- from fixed list; drives policy gating (F25)
  policy_tier          text NOT NULL DEFAULT 'standard' CHECK (policy_tier IN ('standard','restricted','blocked')),
  delivery_options     jsonb NOT NULL DEFAULT '[]',  -- [{"id":"mainland","label":"Lagos Mainland","fee_kobo":250000}]
  confirm_sla_minutes  int  NOT NULL DEFAULT 120 CHECK (confirm_sla_minutes BETWEEN 15 AND 1440),
  payment_provider     text NOT NULL DEFAULT 'paystack',
  provider_subaccount  text,                 -- split settlement target; Katalog never holds funds (§9)
  next_product_seq     int  NOT NULL DEFAULT 1,
  quality_score        numeric(5,2) NOT NULL DEFAULT 100,  -- internal: blocks/complaints (F23)
  language             text NOT NULL DEFAULT 'en',
  plan                 text NOT NULL DEFAULT 'starter' CHECK (plan IN ('starter','growth','pro')),    -- §14.8
  fee_bearer           text NOT NULL DEFAULT 'seller' CHECK (fee_bearer IN ('seller','customer')),  -- §9.9
  away_until           timestamptz,                  -- away mode (§3.12)
  feature_flags        jsonb NOT NULL DEFAULT '{}',  -- per-shop flags (§13.6 rule 11)
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shops_phone_number_idx ON shops (wa_phone_number_id) WHERE status = 'active';

CREATE TABLE sellers (
  id                 uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id            uuid NOT NULL REFERENCES shops(id),
  wa_id              text NOT NULL CHECK (wa_id ~ '^[1-9][0-9]{7,14}$'),
  bsuid              text,
  display_name       text,
  role               text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner','staff','recovery')),  -- recovery: PIN-reset approver, `lock shop` (§10.3)
  pin_hash           text,                  -- argon2id; NULL until ONBOARDING_PIN done
  pin_failed_count   int  NOT NULL DEFAULT 0,
  pin_locked_until   timestamptz,
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active','removed')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, wa_id)
);
-- Stage 1 decision: one WhatsApp number manages one shop. Drop this index to allow multi-shop later.
CREATE UNIQUE INDEX sellers_one_shop_per_number ON sellers (wa_id) WHERE status = 'active' AND role <> 'recovery';

-- ============ 2. catalogue ============
CREATE TABLE products (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id          uuid NOT NULL REFERENCES shops(id),
  code             text NOT NULL CHECK (code ~ '^P[0-9]{1,6}$'),     -- P12
  name             text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description      text CHECK (char_length(description) <= 900),
  base_price_kobo  bigint NOT NULL CHECK (base_price_kobo > 0),
  status           product_status NOT NULL DEFAULT 'active',
  policy_flags     text[] NOT NULL DEFAULT '{}',                    -- e.g. {human_hair}
  source_caption   text,                                            -- what the seller typed (for re-parse/debug)
  meta_retailer_id text,                                            -- Stage 2: catalog sync
  search           tsvector GENERATED ALWAYS AS (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(description,''))) STORED,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, code),
  UNIQUE (shop_id, id)                                              -- target for composite FKs
);
CREATE INDEX products_shop_status_idx ON products (shop_id, status, updated_at DESC);
CREATE INDEX products_search_idx ON products USING gin (search);
CREATE INDEX products_name_trgm_idx ON products USING gin (name gin_trgm_ops);

CREATE TABLE variants (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id          uuid NOT NULL,
  product_id       uuid NOT NULL,
  code             text NOT NULL CHECK (code ~ '^V[0-9]{1,3}$'),    -- V1..; deep link AMK-P12 then V picked in chat
  label            text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 20), -- 'M', 'Red / M' (fits a 20-char button)
  options          jsonb NOT NULL DEFAULT '{}',                     -- {"size":"M","colour":"Red"}
  price_kobo       bigint CHECK (price_kobo > 0),                   -- NULL = product base price
  track_inventory  boolean NOT NULL DEFAULT true,
  stock_on_hand    int NOT NULL DEFAULT 0 CHECK (stock_on_hand >= 0),
  available        int NOT NULL DEFAULT 0 CHECK (available >= 0),   -- on_hand minus active reservations
  position         int NOT NULL DEFAULT 0,
  is_active        boolean NOT NULL DEFAULT true,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, product_id) REFERENCES products (shop_id, id),
  UNIQUE (product_id, code),
  UNIQUE (shop_id, id),
  CHECK (available <= stock_on_hand OR NOT track_inventory)
);
CREATE INDEX variants_product_idx ON variants (shop_id, product_id, position);

CREATE TABLE product_images (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id              uuid NOT NULL REFERENCES shops(id),
  product_id           uuid,                          -- NULL while product is a draft
  storage_key          text NOT NULL,                 -- originals/<shop>/<sha256>.jpg
  sha256               char(64) NOT NULL,
  width                int, height int, bytes int,
  source_wa_media_id   text,                          -- inbound media id (valid 7 days)
  wa_media_id          text,                          -- our upload for sending (valid 30 days)
  wa_media_phone_id    text,                          -- media IDs are scoped to a sending number
  wa_media_expires_at  timestamptz,
  position             int NOT NULL DEFAULT 0,
  created_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, sha256)
);
CREATE INDEX product_images_product_idx ON product_images (shop_id, product_id, position);
CREATE INDEX product_images_media_refresh_idx ON product_images (wa_media_expires_at) WHERE wa_media_id IS NOT NULL;

-- ============ 3. customers (global) ============
CREATE TABLE customers (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  wa_id            text UNIQUE CHECK (wa_id ~ '^[1-9][0-9]{7,14}$'),  -- may be NULL for username users (F28)
  bsuid            text UNIQUE,
  profile_name     text,                     -- from webhook contacts[].profile.name; untrusted display only
  saved_name       text,                     -- from checkout Flow
  saved_phone      text,                     -- delivery phone (normalised)
  saved_area       text,
  saved_address    text,
  language         text NOT NULL DEFAULT 'en',
  opted_out_at     timestamptz,              -- "STOP": never message again except replies to their own inbound
  opted_out_shop_ids uuid[] NOT NULL DEFAULT '{}',  -- "stop AMK": per-shop suppression (§10.5)
  created_at       timestamptz NOT NULL DEFAULT now(),
  last_seen_at     timestamptz,
  CHECK (wa_id IS NOT NULL OR bsuid IS NOT NULL)
);

-- ============ 4. carts & orders ============
CREATE TABLE carts (
  id                     uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id                uuid NOT NULL REFERENCES shops(id),
  customer_id            uuid NOT NULL REFERENCES customers(id),
  status                 cart_status NOT NULL DEFAULT 'active',
  source_status_post_id  uuid,               -- attribution from deep-link src
  expires_at             timestamptz NOT NULL DEFAULT now() + interval '48 hours',
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id)
);
CREATE UNIQUE INDEX carts_one_active ON carts (shop_id, customer_id) WHERE status = 'active';

CREATE TABLE cart_items (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id          uuid NOT NULL,
  cart_id          uuid NOT NULL,
  variant_id       uuid NOT NULL,
  qty              int NOT NULL CHECK (qty BETWEEN 1 AND 99),
  unit_price_kobo  bigint NOT NULL CHECK (unit_price_kobo > 0),   -- display snapshot; re-priced at checkout
  added_at         timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, cart_id) REFERENCES carts (shop_id, id) ON DELETE CASCADE,
  FOREIGN KEY (shop_id, variant_id) REFERENCES variants (shop_id, id),
  UNIQUE (cart_id, variant_id)
);

CREATE TABLE orders (
  id                     uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id                uuid NOT NULL REFERENCES shops(id),
  code                   text NOT NULL UNIQUE CHECK (code ~ '^KT-[0-9]{4,9}$'),   -- KT-4821
  customer_id            uuid NOT NULL REFERENCES customers(id),
  cart_id                uuid,
  status                 order_status NOT NULL DEFAULT 'draft',
  version                int NOT NULL DEFAULT 1,       -- bumped on every change; order-card cache key
  currency               char(3) NOT NULL DEFAULT 'NGN',
  subtotal_kobo          bigint NOT NULL CHECK (subtotal_kobo >= 0),
  delivery_fee_kobo      bigint NOT NULL DEFAULT 0 CHECK (delivery_fee_kobo >= 0),
  total_kobo             bigint GENERATED ALWAYS AS (subtotal_kobo + delivery_fee_kobo) STORED,
  customer_name          text,
  customer_phone         text,                         -- delivery phone shared with seller (consented in Flow)
  delivery_area          text,
  delivery_address       text,
  customer_note          text CHECK (char_length(customer_note) <= 300),
  source_status_post_id  uuid,
  idempotency_key        text NOT NULL UNIQUE,         -- 'checkout:<wamid of Flow reply>' or 'draft:<cart_id>:<n>'
  decline_reason         text,
  flags                  text[] NOT NULL DEFAULT '{}', -- labels, not states: test, underpaid, overpaid, late_payment, disputed, paid_outside_katalog
  confirm_deadline_at    timestamptz,
  payment_deadline_at    timestamptz,
  confirmed_at           timestamptz,
  paid_at                timestamptz,
  delivered_at           timestamptz,
  closed_at              timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, id)
);
CREATE INDEX orders_shop_status_idx    ON orders (shop_id, status, created_at DESC);
CREATE INDEX orders_customer_idx       ON orders (customer_id, created_at DESC);
CREATE INDEX orders_confirm_due_idx    ON orders (confirm_deadline_at) WHERE status = 'pending_confirmation';
CREATE INDEX orders_payment_due_idx    ON orders (payment_deadline_at) WHERE status = 'awaiting_payment';

CREATE TABLE order_items (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id              uuid NOT NULL,
  order_id             uuid NOT NULL,
  product_id           uuid NOT NULL,
  variant_id           uuid NOT NULL,
  product_code         text NOT NULL,          -- snapshot 'P12'
  name_snapshot        text NOT NULL,
  variant_label        text NOT NULL,
  image_key            text,                   -- snapshot for order card even if product later edited
  unit_price_kobo      bigint NOT NULL CHECK (unit_price_kobo > 0),
  qty                  int NOT NULL CHECK (qty BETWEEN 1 AND 99),
  line_total_kobo      bigint GENERATED ALWAYS AS (unit_price_kobo * qty) STORED,
  FOREIGN KEY (shop_id, order_id) REFERENCES orders (shop_id, id),
  UNIQUE (order_id, variant_id)
);

CREATE TABLE inventory_reservations (
  id           uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id      uuid NOT NULL,
  variant_id   uuid NOT NULL,
  order_id     uuid NOT NULL,
  qty          int NOT NULL CHECK (qty > 0),
  status       reservation_status NOT NULL DEFAULT 'active',
  expires_at   timestamptz NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  closed_at    timestamptz,
  FOREIGN KEY (shop_id, variant_id) REFERENCES variants (shop_id, id),
  FOREIGN KEY (shop_id, order_id)   REFERENCES orders (shop_id, id),
  UNIQUE (order_id, variant_id)
);
CREATE INDEX reservations_expiry_idx ON inventory_reservations (expires_at) WHERE status = 'active';

-- ============ 5. money ============
CREATE TABLE virtual_accounts (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id          uuid NOT NULL,
  order_id         uuid NOT NULL,
  provider         text NOT NULL,                 -- paystack | monnify | flutterwave
  provider_ref     text NOT NULL,
  account_number   text NOT NULL CHECK (account_number ~ '^[0-9]{10}$'),   -- NUBAN
  bank_name        text NOT NULL,
  account_name     text NOT NULL,                 -- e.g. "KATALOG/AMAKA STYLES"
  amount_kobo      bigint NOT NULL CHECK (amount_kobo > 0),
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paid','expired','closed')),
  expires_at       timestamptz NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (shop_id, order_id) REFERENCES orders (shop_id, id),
  UNIQUE (provider, provider_ref)
);
CREATE UNIQUE INDEX va_one_active_per_order ON virtual_accounts (order_id) WHERE status = 'active';
CREATE INDEX va_lookup_idx ON virtual_accounts (provider, account_number);

CREATE TABLE payments (
  id                    uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id               uuid NOT NULL,
  order_id              uuid,                       -- NULL until matched (unmatched transfers go to ops queue)
  virtual_account_id    uuid REFERENCES virtual_accounts(id),
  provider              text NOT NULL,
  provider_reference    text NOT NULL,
  status                payment_status NOT NULL DEFAULT 'pending',
  amount_expected_kobo  bigint,
  amount_received_kobo  bigint NOT NULL CHECK (amount_received_kobo >= 0),
  fee_kobo              bigint NOT NULL DEFAULT 0,
  is_partial            boolean NOT NULL DEFAULT false,
  is_overpayment        boolean NOT NULL DEFAULT false,
  payer_name            text,                       -- from provider; shown to seller for reconciliation
  payer_bank            text,
  raw                   jsonb NOT NULL,             -- verified provider payload
  received_at           timestamptz NOT NULL,
  verified_at           timestamptz,                -- set when the verify API confirms (pending → successful, §9.6)
  created_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_reference)             -- idempotency for webhooks + reconciliation polls
);
CREATE INDEX payments_order_idx ON payments (shop_id, order_id);

CREATE TABLE payouts (
  id                     uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id                uuid NOT NULL REFERENCES shops(id),
  payment_id             uuid REFERENCES payments(id),
  provider               text NOT NULL,
  provider_settlement_ref text,
  gross_kobo             bigint NOT NULL,
  katalog_fee_kobo       bigint NOT NULL DEFAULT 0,
  provider_fee_kobo      bigint NOT NULL DEFAULT 0,
  net_kobo               bigint NOT NULL,
  status                 text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','settled','failed')),
  settled_at             timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_settlement_ref)
);

-- ============ 6. messaging (global) ============
CREATE TABLE conversations (
  id                    uuid PRIMARY KEY DEFAULT uuidv7(),
  phone_number_id       text NOT NULL,             -- which Katalog/seller number this chat is on
  wa_id                 text,                      -- participant phone (nullable: username users)
  bsuid                 text,
  active_persona        persona NOT NULL DEFAULT 'customer',
  customer_state        customer_state NOT NULL DEFAULT 'IDLE',
  customer_ctx          jsonb NOT NULL DEFAULT '{}',   -- {"shop_id":..,"product_id":..,"variant_id":..,"cart_id":..,"order_code":..}
  seller_state          seller_state,                  -- NULL if not a seller
  seller_ctx            jsonb NOT NULL DEFAULT '{}',   -- {"draft":{...}, "editing_product_id":..}
  current_shop_id       uuid,                          -- customer's shop context
  language              text NOT NULL DEFAULT 'en',
  last_inbound_at       timestamptz,
  window_expires_at     timestamptz,                   -- last_inbound_at + 24h (or FEP expiry, F7)
  entry_point           text,                          -- 'status_link' | 'ctwa' | 'direct' | 'web_catalogue'
  unknown_input_streak  int NOT NULL DEFAULT 0,
  human_takeover_until  timestamptz,                   -- Model B: seller typing manually -> bot silent
  version               int NOT NULL DEFAULT 1,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (wa_id IS NOT NULL OR bsuid IS NOT NULL)
);
CREATE UNIQUE INDEX conversations_phone_wa  ON conversations (phone_number_id, wa_id) WHERE wa_id IS NOT NULL;
CREATE UNIQUE INDEX conversations_phone_bsu ON conversations (phone_number_id, bsuid) WHERE bsuid IS NOT NULL;

CREATE TABLE inbound_messages (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  wa_message_id    text NOT NULL UNIQUE,           -- dedupe key (F30)
  phone_number_id  text NOT NULL,
  from_wa_id       text,
  from_bsuid       text,
  type             text NOT NULL,                  -- text|image|interactive|button|order|nfm_reply|...
  payload          jsonb NOT NULL,                 -- the message object, PIN fields redacted at ingress
  context_wamid    text,                           -- message being replied to, if any
  wa_timestamp     timestamptz NOT NULL,
  status           text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processing','done','dead','stale','ignored')),
  attempts         int NOT NULL DEFAULT 0,
  error            text,
  received_at      timestamptz NOT NULL DEFAULT now(),
  processed_at     timestamptz
);  -- Stage 2: PARTITION BY RANGE (received_at) monthly; keep 90 days hot, archive to object storage
CREATE INDEX inbound_unprocessed_idx ON inbound_messages (received_at) WHERE status IN ('received','processing');

CREATE TABLE outbound_messages (
  id                uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id           uuid,                          -- NULL for platform messages (onboarding, help)
  phone_number_id   text NOT NULL,
  to_wa_id          text,
  to_bsuid          text,
  intent            text NOT NULL,                 -- 'product_card','order_card','payment_details',...
  mode              text NOT NULL CHECK (mode IN ('session','template')),
  template_name     text,
  idempotency_key   text NOT NULL UNIQUE,
  payload           jsonb NOT NULL,
  wa_message_id     text UNIQUE,
  status            text NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued','sent','delivered','read','played','failed','deferred','dropped')),
  status_rank       smallint NOT NULL DEFAULT 0,
  pricing_category  text,                          -- from status webhook 'pricing' (F1-F4)
  billable          boolean,
  error_code        int,
  trace_id          text,                          -- OpenTelemetry trace, webhook → reply → status (§12.4)
  attempts          int NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  sent_at           timestamptz, delivered_at timestamptz, read_at timestamptz, failed_at timestamptz
);
CREATE INDEX outbound_shop_cost_idx ON outbound_messages (shop_id, created_at) WHERE billable;
CREATE INDEX outbound_deferred_idx  ON outbound_messages (to_wa_id) WHERE status = 'deferred';

CREATE TABLE message_templates (
  id                   uuid PRIMARY KEY DEFAULT uuidv7(),
  name                 text NOT NULL CHECK (name ~ '^[a-z0-9_]{1,512}$'),
  language             text NOT NULL,              -- 'en', 'en_GB', ...
  version              int NOT NULL DEFAULT 1,
  category_requested   template_category NOT NULL,
  category_approved    template_category,          -- may differ! (F8)
  status               text NOT NULL DEFAULT 'draft',  -- draft|PENDING|APPROVED|REJECTED|PAUSED|DISABLED
  meta_template_id     text,
  waba_id              text NOT NULL,              -- templates are per WABA (Model B: per seller WABA)
  components           jsonb NOT NULL,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  UNIQUE (waba_id, name, language)
);

CREATE TABLE status_posts (
  id               uuid PRIMARY KEY DEFAULT uuidv7(),
  shop_id          uuid NOT NULL REFERENCES shops(id),
  product_id       uuid,                           -- NULL = whole-shop post
  src              text NOT NULL,                  -- 2-4 char attribution code, unique per shop ('7Q')
  image_key        text NOT NULL,
  caption          text NOT NULL,
  deep_link        text NOT NULL,
  phone_number_id  text NOT NULL,                  -- the number the link points to; must stay stable
  link_clicks      int NOT NULL DEFAULT 0,         -- taps on katalog.ng/s/<src> (redirect counter, §8.1)
  clicks_inbound   int NOT NULL DEFAULT 0,         -- inbound messages carrying this src
  orders_count     int NOT NULL DEFAULT 0,
  revenue_kobo     bigint NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, src)
);

-- ============ 7. events (outbox) & audit ============
CREATE TABLE events (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,   -- monotonic for relay ordering
  event_id        uuid NOT NULL UNIQUE DEFAULT uuidv7(),
  shop_id         uuid,
  type            text NOT NULL CHECK (type IN ('order.created','order.confirmed','order.declined','order.expired',
                                                'payment.received','order.delivered','product.created',
                                                'product.updated','inventory.low')),
  aggregate_type  text NOT NULL,
  aggregate_id    uuid NOT NULL,
  payload         jsonb NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  published_at    timestamptz,
  attempts        int NOT NULL DEFAULT 0
);
CREATE INDEX events_unpublished_idx ON events (id) WHERE published_at IS NULL;

CREATE TABLE audit_log (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  shop_id      uuid,
  actor_type   text NOT NULL CHECK (actor_type IN ('seller','customer','system','staff','provider')),
  actor_id     text NOT NULL,                       -- seller id / wa_id / staff email / 'sweeper'
  action       text NOT NULL,                       -- 'order.transition','payout_account.change','pin.reset',...
  target_type  text NOT NULL,
  target_id    text NOT NULL,
  before       jsonb,
  after        jsonb,
  via          text,                                -- 'whatsapp:wamid.X' | 'admin' | 'webhook:paystack'
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_target_idx ON audit_log (target_type, target_id, created_at);
-- ==================== END §7.2 VERBATIM ======================

-- ============ A2. application roles (§7.2 row-level security) ============
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'katalog_app') THEN
    CREATE ROLE katalog_app NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'katalog_system') THEN
    CREATE ROLE katalog_system NOLOGIN BYPASSRLS;
  END IF;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'katalog roles not created (insufficient privilege); provision them out of band';
END
$$;

-- §7.2 line 2210 (part of the verbatim DDL; moved below role creation so the role exists).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'katalog_app') THEN
    REVOKE UPDATE, DELETE ON audit_log FROM katalog_app;
  END IF;
END
$$;

-- ============ A3. row-level security on tenant tables (§7.2) ============
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['shops','sellers','products','variants','product_images','carts','cart_items',
                           'orders','order_items','inventory_reservations','payments','virtual_accounts',
                           'payouts','status_posts']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    -- `shops` has no shop_id column: its tenant key is its own id. GATE: IDEA-WP-01-3
    IF t = 'shops' THEN
      EXECUTE format($p$CREATE POLICY tenant_isolation ON %I
        USING (id = current_setting('app.shop_id', true)::uuid)
        WITH CHECK (id = current_setting('app.shop_id', true)::uuid)$p$, t);
    ELSE
      EXECUTE format($p$CREATE POLICY tenant_isolation ON %I
        USING (shop_id = current_setting('app.shop_id', true)::uuid)
        WITH CHECK (shop_id = current_setting('app.shop_id', true)::uuid)$p$, t);
    END IF;
  END LOOP;
END
$$;
