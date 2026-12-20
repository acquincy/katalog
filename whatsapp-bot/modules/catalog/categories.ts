/**
 * Shop category list - decision D-26 (KATALOG.md §7.2 `shops.category`, §10.11 "Category list", §3.3 J1).
 *
 * The seller picks one of these nine codes at onboarding (WP-06). The code is stored in `shops.category`
 * (CHECK constraint, db/migrations/0002_shop_category_check.sql) and sets the shop's starting
 * `shops.policy_tier`. Product-level screening (§10.11 pipeline) still runs on every product in every category.
 * There is no `blocked` category in the picker: a shop that names a prohibited category is refused at the
 * category step (J1).
 *
 * Labels are copy (`s.category.<code>`, list row title <= 24) and live in /copy (§13.6 rule 12); `label` here is
 * the English rendering, for convenience. Other languages render `labelKey` through getCopy(lang).
 */
import { t } from '@katalog/copy';

export type PolicyTier = 'standard' | 'restricted' | 'blocked';

/** The nine category codes, in picker order (§3.3 J1). */
export const SHOP_CATEGORY_CODES = ['fashion', 'shoes_bags', 'food_cooked', 'beauty', 'hair', 'gadgets', 'home', 'kids', 'other'] as const;
export type ShopCategory = (typeof SHOP_CATEGORY_CODES)[number];

export interface ShopCategoryDef {
  readonly code: ShopCategory;
  /** Copy key of the label shown to the seller (list row title). */
  readonly labelKey: `s.category.${ShopCategory}`;
  /** English label (§3.3 J1), rendered from `labelKey`. */
  readonly label: string;
  /** Starting `shops.policy_tier` (D-26). */
  readonly policyTier: Exclude<PolicyTier, 'blocked'>;
}

const def = (code: ShopCategory, policyTier: ShopCategoryDef['policyTier']): ShopCategoryDef => {
  const labelKey = `s.category.${code}` as const;
  return Object.freeze({ code, labelKey, label: t(labelKey), policyTier });
};

/**
 * D-26 table. `hair` is restricted (every product reviewed; human-hair wigs/extensions hard-blocked per product
 * on Model A, F25); `other` is restricted until staff reclassify the shop.
 */
export const SHOP_CATEGORIES: readonly ShopCategoryDef[] = Object.freeze([
  def('fashion', 'standard'),
  def('shoes_bags', 'standard'),
  def('food_cooked', 'standard'),
  def('beauty', 'standard'),
  def('hair', 'restricted'),
  def('gadgets', 'standard'),
  def('home', 'standard'),
  def('kids', 'standard'),
  def('other', 'restricted'),
]);

const BY_CODE: ReadonlyMap<string, ShopCategoryDef> = new Map(SHOP_CATEGORIES.map((c) => [c.code, c]));

export const isShopCategory = (v: string): v is ShopCategory => BY_CODE.has(v);

/** The category definition for a code; throws on anything outside the D-26 list. */
export function shopCategory(code: string): ShopCategoryDef {
  const c = BY_CODE.get(code);
  if (!c) throw new Error(`unknown shop category: ${code}`);
  return c;
}

/** Starting `shops.policy_tier` for a category (D-26). */
export const startingPolicyTier = (code: ShopCategory): ShopCategoryDef['policyTier'] => shopCategory(code).policyTier;
