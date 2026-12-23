-- From the security review of the new backend. GATE: IDEA-WP-22-19

-- /media asks whether a photo is on a product or a profile each time it is opened.
CREATE INDEX product_images_storage_key_idx ON product_images (storage_key);
CREATE INDEX shops_logo_idx ON shops (logo) WHERE logo IS NOT NULL;

-- Old counters are cleared by this.
CREATE INDEX rate_limits_reset_idx ON rate_limits (reset_at);

-- The admin's checks read every description, so one must never be huge (MAX_DESCRIPTION_CHARS).
ALTER TABLE products ADD CONSTRAINT products_description_length CHECK (char_length(description) <= 600) NOT VALID;
