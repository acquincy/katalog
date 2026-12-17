/**
 * Dev seed data - KATALOG.md §13.4 step 6 (personas) and §0.5 (canonical worked example).
 * Phone numbers are fake (E.164 without plus). Amounts are integer kobo.
 */
import type { ShopCategory } from '@katalog/catalog';
import type { DeliveryOption } from '@katalog/platform';

export interface SeedVariant {
  code: string; // V1..
  label: string; // <= 20 chars (button title)
  options: Record<string, string>;
  stock: number;
}

export interface SeedProduct {
  code: string; // P1..
  name: string;
  description?: string;
  basePriceKobo: number;
  variants: SeedVariant[];
}

export interface SeedShop {
  slug: string;
  shortCode: string;
  name: string;
  category: ShopCategory; // D-26 code (modules/catalog SHOP_CATEGORIES)
  deliveryOptions: DeliveryOption[];
  seller: { waId: string; displayName: string };
  products: SeedProduct[];
}

export interface SeedCustomer {
  waId: string;
  profileName: string;
  savedName: string;
  savedArea: string;
}

const sizes = (labels: string[], stock: number): SeedVariant[] =>
  labels.map((l, i) => ({ code: `V${i + 1}`, label: l, options: { size: l }, stock }));
const oneSize = (stock: number): SeedVariant[] => [{ code: 'V1', label: 'One size', options: {}, stock }];

/** Amaka Styles - seller, fashion, Yaba (§13.4). P11 Head Wrap ₦5,000 and P12 Ankara Gown ₦15,000 S/M/L (§0.5). */
export const AMAKA_STYLES: SeedShop = {
  slug: 'amaka-styles',
  shortCode: 'AMK',
  name: 'Amaka Styles',
  category: 'fashion',
  deliveryOptions: [
    { id: 'pickup', label: 'Pickup (Yaba)', fee_kobo: 0 },
    { id: 'mainland', label: 'Lagos Mainland', fee_kobo: 250_000 },
  ],
  seller: { waId: '2348030000001', displayName: 'Amaka' },
  products: [
    { code: 'P1', name: 'Ankara Two-Piece Set', basePriceKobo: 1_800_000, variants: sizes(['S', 'M', 'L'], 6) },
    { code: 'P2', name: 'Adire Kaftan', basePriceKobo: 1_200_000, variants: sizes(['M', 'L', 'XL'], 5) },
    { code: 'P3', name: 'Aso Oke Gele', basePriceKobo: 850_000, variants: oneSize(12) },
    { code: 'P4', name: 'Lace Blouse', basePriceKobo: 2_200_000, variants: sizes(['S', 'M', 'L'], 4) },
    { code: 'P5', name: 'Ankara Palazzo Trousers', basePriceKobo: 950_000, variants: sizes(['S', 'M', 'L'], 8) },
    { code: 'P6', name: 'Kampala Maxi Skirt', basePriceKobo: 1_100_000, variants: sizes(['S', 'M', 'L'], 7) },
    { code: 'P7', name: 'Agbada Set', basePriceKobo: 3_500_000, variants: sizes(['M', 'L', 'XL'], 3) },
    { code: 'P8', name: 'Ankara Bomber Jacket', basePriceKobo: 1_650_000, variants: sizes(['S', 'M', 'L'], 5) },
    { code: 'P9', name: 'Beaded Necklace', basePriceKobo: 600_000, variants: oneSize(15) },
    { code: 'P10', name: 'Ankara Tote Bag', basePriceKobo: 750_000, variants: oneSize(10) },
    { code: 'P11', name: 'Head Wrap', description: 'One size', basePriceKobo: 500_000, variants: oneSize(20) },
    { code: 'P12', name: 'Ankara Gown', basePriceKobo: 1_500_000, variants: sizes(['S', 'M', 'L'], 10) },
  ],
};

/** Mama Tobi's Kitchen - seller, food, daily menu (§13.4). */
export const MAMA_TOBIS_KITCHEN: SeedShop = {
  slug: 'mama-tobis-kitchen',
  shortCode: 'MTK',
  name: "Mama Tobi's Kitchen",
  category: 'food_cooked',
  deliveryOptions: [{ id: 'pickup', label: 'Pickup', fee_kobo: 0 }],
  seller: { waId: '2348030000002', displayName: 'Mama Tobi' },
  products: [
    { code: 'P1', name: 'Jollof Rice (1 plate)', basePriceKobo: 350_000, variants: oneSize(30) },
    { code: 'P2', name: 'Small Chops Tray', basePriceKobo: 1_500_000, variants: oneSize(5) },
    { code: 'P3', name: 'Egusi Soup (1 litre)', basePriceKobo: 1_200_000, variants: oneSize(8) },
  ],
};

export const SEED_SHOPS: readonly SeedShop[] = [AMAKA_STYLES, MAMA_TOBIS_KITCHEN];

/** Customers (§13.4): Tunde (Yaba, Lagos mainland), Chioma (Lekki, Lagos island). */
export const SEED_CUSTOMERS: readonly SeedCustomer[] = [
  { waId: '2348031234567', profileName: 'Tunde', savedName: 'Tunde', savedArea: 'Yaba' },
  { waId: '2348039876543', profileName: 'Chioma', savedName: 'Chioma', savedArea: 'Lekki' },
];
