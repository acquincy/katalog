/**
 * modules/notify - public API (§6.5: outbound sender, template registry, window logic, rate limiters).
 * The only sender (§13.6 rule 5). Import only from here.
 *
 * The Graph messages client (CloudApiTransport) is deliberately NOT exported: other code obtains a
 * transport through `createTransport(config)` and sends only through `send()` (§13.3 rule 3).
 */
export * from './contract.js';
export {
  CircuitBreakers,
  createNotifier,
  KatalogNotifier,
  RetryLaterError,
  type NotifierDeps,
  type OutboundJob,
  type ProcessOutcome,
  type StoredPayload,
} from './notifier.js';
export { decide, isWindowOpen, windowFromConversation, SERVICE_WINDOW_MS, WINDOW_SAFETY_MS, type Delivery, type DecideInput } from './decide.js';
export {
  FLOW_TOKEN_PREFIXES,
  INTERACTIVE_ID_PREFIXES,
  INTERACTIVE_ID_RE,
  isFlowToken,
  isInteractiveId,
  OutboundValidationError,
  payloadProblems,
  validateRequest,
} from './validate.js';
export { prependToBody, renderGraphBody, FLOW_MESSAGE_VERSION, type GraphBody, type MediaUrlResolver } from './render.js';
export {
  bodyParamCount,
  defaultTemplateRegistry,
  loadTemplateDefs,
  templateRuleProblems,
  TemplateRegistry,
  TEMPLATE_CATEGORIES,
  TEMPLATES_DIR,
  type TemplateDef,
  type TemplateParams,
  type TemplateRef,
} from './templates.js';
export { createTransport, type CreateTransportOptions } from './transports/index.js';
export {
  DEFAULT_SIM_STORE_PATH,
  FileSimStore,
  MemorySimStore,
  SimTransport,
  type SimFault,
  type SimRecord,
  type SimStore,
  type SimTransportOptions,
} from './transports/sim.js';
