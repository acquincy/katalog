/**
 * modules/identity - public API (KATALOG.md §6.5: phone normalisation, sellers, customers, PIN hashing, BSUID mapping).
 * Each module exposes ONLY this index.ts (§13.3 rule 1). Owner: WP-04 (identity), WP-06 (PIN, onboarding).
 */
export const MODULE = 'identity' as const;
export { E164_NO_PLUS_RE, isE164NoPlus, normalisePhone, waMeLink, type NormalisePhoneOptions } from './phone.js';
export {
  findActiveSeller,
  findShopOwnerWaId,
  getOrCreateCustomer,
  isActiveSellerOf,
  optInCustomer,
  optOutCustomer,
  type CustomerRecord,
  type Participant,
  type SellerRecord,
} from './repo.js';
