/**
 * modules/catalog - public API (KATALOG.md §6.5: shops, products, variants, images, product codes, status posts).
 * Each module exposes ONLY this index.ts (§13.3 rule 1). Owner: WP-06, WP-07, WP-09, WP-18.
 * Placeholder created by WP-01; the owning work package fills it in.
 */
export const MODULE = 'catalog' as const;
// WP-04 (additive): read-only lookups for the conversation router (§8.1 resolution, §8.2 rule 1).
export {
  findProductByCode,
  findShopByCode,
  findShopById,
  findShopByOwnNumber,
  isShopPhoneNumber,
  listShopProducts,
  type ProductListItem,
  type ProductSummary,
  type ShopSummary,
  type VariantSummary,
} from './lookup.js';
// D-26: canonical shop category list with labels and starting policy_tier (WP-06 builds the onboarding gate).
export {
  SHOP_CATEGORIES,
  SHOP_CATEGORY_CODES,
  isShopCategory,
  shopCategory,
  startingPolicyTier,
  type PolicyTier,
  type ShopCategory,
  type ShopCategoryDef,
} from './categories.js';
