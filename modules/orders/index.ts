/**
 * modules/orders - public API (KATALOG.md §6.5: carts, checkout, orders, reservations, order codes, expiry).
 * Each module exposes ONLY this index.ts (§13.3 rule 1). Owner: WP-10, WP-11 (order codes §7.7: WP-04).
 * Placeholder created by WP-01; the owning work package fills it in.
 */
export const MODULE = 'orders' as const;
export {
  configureOrderCodes,
  isOrderCode,
  newOrderCode,
  OrderCodeGenerator,
  OrderCodeSpaceExhaustedError,
  ORDER_CODE_ATTEMPTS,
  ORDER_CODE_MAX_DIGITS,
  ORDER_CODE_MIN_DIGITS,
  ORDER_CODE_PREFIX,
  ORDER_CODE_RE,
  parseOrderCode,
  type OrderCodeGeneratorOptions,
  type OrderCodeStats,
} from './code.js';
