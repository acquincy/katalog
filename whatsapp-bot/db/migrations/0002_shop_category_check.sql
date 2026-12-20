-- 0002 - shops.category is one of the D-26 codes (KATALOG.md §7.2 shops.category, §10.11 "Category list").
-- Forward-only (§13.8): 0001 is never edited. The list mirrors modules/catalog SHOP_CATEGORY_CODES
-- (test/db/migrations.test.ts keeps them in step).

-- Dev databases seeded before D-26 used `food` for Mama Tobi's Kitchen; D-26 names it `food_cooked`.
UPDATE shops SET category = 'food_cooked' WHERE category = 'food';

ALTER TABLE shops
  ADD CONSTRAINT shops_category_check
  CHECK (category IN ('fashion','shoes_bags','food_cooked','beauty','hair','gadgets','home','kids','other'));
