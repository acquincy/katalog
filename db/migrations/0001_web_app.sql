-- The web app's tables. Table and column names follow KATALOG.md §7.2 where the thing is the
-- same (shops, sellers, products, variants, product_images, audit_log); what §7.2 has no name
-- for is listed in the idea file. Money is integer kobo, phones are E.164 without the plus,
-- times are timestamptz in UTC. GATE: IDEA-WP-22-19

CREATE TABLE sellers (
  id                uuid PRIMARY KEY,
  email             text NOT NULL UNIQUE CHECK (email = lower(email) AND char_length(email) <= 254),
  password_hash     text NOT NULL,
  email_verified_at timestamptz NOT NULL,          -- a seller exists only once the emailed code is entered
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Signed-in browsers. Only the sha256 of the cookie is kept.
CREATE TABLE seller_sessions (
  token_hash  char(64) PRIMARY KEY,
  seller_id   uuid NOT NULL REFERENCES sellers(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL
);
CREATE INDEX seller_sessions_seller_idx ON seller_sessions (seller_id);
CREATE INDEX seller_sessions_expires_idx ON seller_sessions (expires_at);

-- One row for each time a code is asked for. The browser that asked holds the token, so a code
-- only works there: nobody can start a sign-up for an address and have its owner finish it.
CREATE TABLE email_codes (
  token_hash     char(64) PRIMARY KEY,
  email          text NOT NULL,
  purpose        text NOT NULL CHECK (purpose IN ('sign_up', 'reset_password')),
  code_hash      char(64) NOT NULL,
  password_hash  text,                              -- sign_up only: becomes the seller's
  wrong_tries    int NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL
);
CREATE INDEX email_codes_expires_idx ON email_codes (expires_at);

-- Counters for sign-in, codes and feedback. Keys are hashed: no address is readable here.
CREATE TABLE rate_limits (
  key       text PRIMARY KEY,
  hits      int NOT NULL,
  reset_at  timestamptz NOT NULL
);

CREATE TABLE shops (
  id                uuid PRIMARY KEY,
  seller_id         uuid NOT NULL UNIQUE REFERENCES sellers(id),
  slug              text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_code        text NOT NULL,
  name              text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  phone             text NOT NULL CHECK (phone ~ '^[1-9][0-9]{7,14}$'),
  tagline           text NOT NULL DEFAULT '',
  location          text NOT NULL DEFAULT '',
  logo              text,
  sections          jsonb NOT NULL DEFAULT '[]',
  shared_at         timestamptz,
  next_product_seq  int NOT NULL DEFAULT 1,
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- Every username a shop has or had. The primary key is what stops two shops taking one name,
-- even at the same moment; former ones stay so old links forward.
CREATE TABLE shop_slugs (
  slug      text PRIMARY KEY,
  shop_id   uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  position  int NOT NULL                             -- 0 = the current one, then newest first
);
CREATE INDEX shop_slugs_shop_idx ON shop_slugs (shop_id, position);

CREATE TABLE products (
  id               uuid PRIMARY KEY,
  shop_id          uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  code             text NOT NULL CHECK (code ~ '^P[0-9]{1,6}$'),
  name             text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description      text NOT NULL DEFAULT '',
  base_price_kobo  bigint NOT NULL CHECK (base_price_kobo > 0),
  compare_at_kobo  bigint,
  category         text NOT NULL DEFAULT '',
  stock            int CHECK (stock >= 0),           -- NULL = not counted
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (shop_id, code)
);

CREATE TABLE variants (
  id          uuid PRIMARY KEY,
  shop_id     uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  code        text NOT NULL CHECK (code ~ '^V[0-9]{1,4}$'),
  label       text NOT NULL,
  price_kobo  bigint CHECK (price_kobo > 0),         -- NULL = the product's price
  stock       int CHECK (stock >= 0),
  position    int NOT NULL,
  UNIQUE (product_id, code)
);
CREATE INDEX variants_shop_idx ON variants (shop_id);

CREATE TABLE product_images (
  product_id   uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  shop_id      uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  storage_key  text NOT NULL,                        -- the file name in the bucket, served at /media/<name>
  position     int NOT NULL,
  PRIMARY KEY (product_id, storage_key)
);
CREATE INDEX product_images_shop_idx ON product_images (shop_id);

-- What the admin decided. Apart from the shops, so no seller edit can undo one. IDEA-WP-22-18
CREATE TABLE moderation_decisions (
  target_id    uuid PRIMARY KEY,
  target_type  text NOT NULL CHECK (target_type IN ('shop', 'product')),
  decision     text NOT NULL CHECK (decision IN ('taken_down', 'approved')),
  reason       text NOT NULL DEFAULT '',
  fingerprint  text NOT NULL,
  images       jsonb NOT NULL DEFAULT '[]',
  decided_at   timestamptz NOT NULL
);

-- Lines are only ever added. details holds the words the activity screen shows; phones in it are masked.
CREATE TABLE audit_log (
  id          uuid PRIMARY KEY,
  seq         bigint GENERATED ALWAYS AS IDENTITY,   -- the order lines were written in
  shop_id     uuid,
  actor_type  text NOT NULL CHECK (actor_type IN ('seller', 'admin')),
  actor_id    text,                                  -- the seller's id
  action      text NOT NULL,
  details     jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_seq_idx ON audit_log (seq DESC);

CREATE TABLE admin_sessions (
  token_hash     char(64) PRIMARY KEY,
  password_hash  char(64) NOT NULL,                  -- sha256 of the stored hash: a new password signs everyone out
  expires_at     timestamptz NOT NULL
);

-- What people tell Katalog, and what Katalog said back.
CREATE TABLE feedback (
  id          uuid PRIMARY KEY,
  seller_id   uuid REFERENCES sellers(id) ON DELETE SET NULL,  -- NULL = sent without signing in
  kind        text NOT NULL CHECK (kind IN ('idea', 'problem', 'other')),
  message     text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  page        text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'looking', 'done', 'closed')),
  reply       text NOT NULL DEFAULT '',
  replied_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX feedback_seller_idx ON feedback (seller_id, created_at DESC);
CREATE INDEX feedback_status_idx ON feedback (status, created_at DESC);
