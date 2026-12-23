-- Which app a visit came from, as part of the same daily totals. '' = counted before this, or a
-- thing that has no source. Still nothing about a person. GATE: IDEA-WP-22-20
ALTER TABLE daily_counts ADD COLUMN source text NOT NULL DEFAULT ''
  CHECK (source IN ('', 'whatsapp', 'instagram', 'tiktok', 'facebook', 'x', 'telegram', 'qr', 'search', 'website', 'unknown'));
ALTER TABLE daily_counts DROP CONSTRAINT daily_counts_day_event_shop_id_key;
ALTER TABLE daily_counts ADD CONSTRAINT daily_counts_one_row UNIQUE NULLS NOT DISTINCT (day, event, shop_id, source);
