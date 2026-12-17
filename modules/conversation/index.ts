/** modules/conversation - public API (§6.5). Import only from here (§13.3 rule 1). */
export * from './contract.js';
export { processInbound, processInboundJob, STALE_AFTER_MS, DELAY_PREFIX_AFTER_MS, WINDOW_MS } from './engine.js';
export { classify } from './classify.js';
export { route, applyIdleTimeout, SHOP_CONTEXT_MS } from './router.js';
export {
  CUSTOMER_STATES,
  CUSTOMER_TRANSITIONS,
  IDLE_TIMEOUT_MS,
  SELLER_STATES,
  SELLER_TRANSITIONS,
  customerTransition,
  sellerTransition,
  type CustomerEvent,
  type SellerEvent,
  type TransitionResult,
} from './states.js';
export { formatDeepLink, parseDeepLink, RESERVED_SHOP_CODES, type DeepLinkToken } from './deeplink.js';
export { buildId, parseId, personaOf, shopOf, MAX_ID_LENGTH, type ParsedId, type ParseIdResult, type ProductRef } from './ids.js';
export { matchGlobalCommand, matchSellerCommand, normaliseCommandText, type GlobalCommand } from './commands.js';
export type { ConvoState, CustomerCtx, Effect, InboundEvent, ResolvedTarget, RouteContext, RouteResult, SellerCtx, SellerInfo } from './types.js';
