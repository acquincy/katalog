-- What the owner's dashboard counts: one number per day, per thing, per shop. There is no row
-- for a person and nothing about one: no address, no id, no device. GATE: IDEA-WP-22-20
CREATE TABLE daily_counts (
  day      date NOT NULL,                            -- in Africa/Lagos
  event    text NOT NULL CHECK (event IN ('front', 'sign_up', 'share', 'visit', 'product', 'cart', 'buy', 'reached', 'error')),
  shop_id  uuid,                                     -- NULL = the site itself, not one shop
  hits     int NOT NULL DEFAULT 0,
  UNIQUE NULLS NOT DISTINCT (day, event, shop_id)
);
CREATE INDEX daily_counts_shop_idx ON daily_counts (shop_id, event, day);

-- The dashboard asks who changed something between two dates.
CREATE INDEX audit_log_created_idx ON audit_log (created_at);
