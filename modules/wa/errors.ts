/**
 * Meta Cloud API error codes -> actions - KATALOG.md §13.6 rule 14 (lines 5401-5412) and §6.6
 * (lines 1549-1551). Owner: WP-03.
 *
 * Every failed send is classified into exactly one of the four actions in `WaErrorAction`:
 *   retry_with_backoff | switch_to_template | drop_and_alert | pause_number
 * The outbound handler in modules/notify executes the action.
 *
 * > ⚠️ Verify (§6.6 line 1553, §13.6 line 5412): every code and meaning below against Meta's current
 * > error-code reference for the pinned Graph API version before go-live. The list comes from the spec
 * > (which says it is from memory of 2025 docs). GATE: IDEA-WP-03-1
 */
import type { WaErrorAction } from './contract.js';

export interface WaErrorRule {
  action: WaErrorAction;
  /** Retrying the same request can succeed (the queue backs off: 2 s ... 5 min, <= 8 attempts, §6.6). */
  retryable: boolean;
  /** Our understanding of the code (§13.6 rule 14 "Meaning (as we understand it)"). */
  meaning: string;
  /**
   * Circuit breaker to trip, if any. §6.6: spam/policy errors "circuit-break that shop's outbound and page
   * ops"; §13.6 rule 14: 368 / 131031 -> pause_number. GATE: IDEA-WP-03-2
   */
  breaker?: 'shop' | 'number';
  /** Page on-call (§12) as well as logging. */
  page?: boolean;
  /** §6.6 "throughput error (130429)... lower the bucket rate". */
  slowDownNumber?: boolean;
}

/** Spec-listed codes (§6.6 + §13.6 rule 14). */
export const WA_ERROR_RULES: Readonly<Record<number, WaErrorRule>> = Object.freeze({
  131047: { action: 'switch_to_template', retryable: false, meaning: 'Re-engagement: more than 24h since the user\'s last message' },
  130429: { action: 'retry_with_backoff', retryable: true, meaning: 'Throughput rate limit hit', slowDownNumber: true },
  131056: { action: 'retry_with_backoff', retryable: true, meaning: 'Pair rate limit (too many messages to one user); delay that recipient' },
  131026: { action: 'drop_and_alert', retryable: false, meaning: 'Message undeliverable (not a WhatsApp user, old app)' },
  131052: { action: 'drop_and_alert', retryable: false, meaning: 'Media download error (inbound media: re-request, then ask the user to resend - WP-08)' },
  131048: { action: 'drop_and_alert', retryable: false, meaning: 'Spam rate limit / policy', breaker: 'shop', page: true },
  368: { action: 'pause_number', retryable: false, meaning: 'Policy enforcement: temporarily blocked', breaker: 'number', page: true },
  131031: { action: 'pause_number', retryable: false, meaning: 'Account restricted / locked', breaker: 'number', page: true },
});

/** §6.6: "Template parameter or format errors (132xxx): mark failed and alert." */
const TEMPLATE_ERROR: WaErrorRule = { action: 'drop_and_alert', retryable: false, meaning: 'Template parameter or format error (132xxx)', page: true };
const TRANSIENT: WaErrorRule = { action: 'retry_with_backoff', retryable: true, meaning: 'Transient: HTTP 5xx, 429, timeout or network error' };
const UNKNOWN: WaErrorRule = { action: 'drop_and_alert', retryable: false, meaning: 'Unknown permanent error (4xx with an unlisted code)' };

export interface WaErrorInput {
  /** HTTP status of the Graph response; null for timeouts / network errors (no response). */
  httpStatus: number | null;
  /** `error.code` from the Graph error body (null when absent). */
  metaCode: number | null;
}

export interface WaErrorClassification extends WaErrorRule {
  code: number | null;
}

/**
 * Classify a failed send. Order: listed Meta codes first, then 132xxx, then transport-level signals
 * (no response / 5xx / 429 -> retry), otherwise a permanent failure (drop_and_alert).
 */
export function classifyWaError(e: WaErrorInput): WaErrorClassification {
  const code = e.metaCode;
  if (code !== null) {
    const rule = WA_ERROR_RULES[code];
    if (rule) return { ...rule, code };
    if (code >= 132000 && code < 133000) return { ...TEMPLATE_ERROR, code };
  }
  if (e.httpStatus === null || e.httpStatus >= 500 || e.httpStatus === 429) return { ...TRANSIENT, code };
  return { ...UNKNOWN, code };
}
