/** D-26 shop category list: codes, labels (copy), starting policy_tier. */
import { describe, expect, it } from 'vitest';
import { copyLength, COPY_LIMITS, enNG } from '@katalog/copy';
import { isShopCategory, SHOP_CATEGORIES, SHOP_CATEGORY_CODES, shopCategory, startingPolicyTier } from '@katalog/catalog';

describe('shop categories (D-26)', () => {
  it('is exactly the nine D-26 codes, in J1 picker order', () => {
    expect(SHOP_CATEGORY_CODES).toEqual(['fashion', 'shoes_bags', 'food_cooked', 'beauty', 'hair', 'gadgets', 'home', 'kids', 'other']);
    expect(SHOP_CATEGORIES.map((c) => c.code)).toEqual([...SHOP_CATEGORY_CODES]);
  });

  it('labels come from s.category.<code> copy keys and fit a list row title', () => {
    expect(Object.fromEntries(SHOP_CATEGORIES.map((c) => [c.code, c.label]))).toEqual({
      fashion: 'Clothes & fashion',
      shoes_bags: 'Shoes & bags',
      food_cooked: 'Food & drinks (cooked)',
      beauty: 'Beauty & skincare',
      hair: 'Hair care & accessories',
      gadgets: 'Phones & gadgets',
      home: 'Home & kitchen',
      kids: 'Kids & baby',
      other: 'Something else',
    });
    for (const c of SHOP_CATEGORIES) {
      expect(c.labelKey).toBe(`s.category.${c.code}`);
      expect(enNG[c.labelKey].slot).toBe('rowTitle');
      expect(copyLength(c.label)).toBeLessThanOrEqual(COPY_LIMITS.listRowTitle);
    }
  });

  it('hair and other start restricted; the rest standard; none blocked', () => {
    const tiers = Object.fromEntries(SHOP_CATEGORIES.map((c) => [c.code, c.policyTier]));
    expect(tiers).toEqual({
      fashion: 'standard',
      shoes_bags: 'standard',
      food_cooked: 'standard',
      beauty: 'standard',
      hair: 'restricted',
      gadgets: 'standard',
      home: 'standard',
      kids: 'standard',
      other: 'restricted',
    });
    expect(startingPolicyTier('hair')).toBe('restricted');
    expect(startingPolicyTier('fashion')).toBe('standard');
  });

  it('rejects codes outside the list (the old seed value `food` included)', () => {
    expect(isShopCategory('food_cooked')).toBe(true);
    expect(isShopCategory('food')).toBe(false);
    expect(() => shopCategory('food')).toThrow(/unknown shop category/);
  });
});
