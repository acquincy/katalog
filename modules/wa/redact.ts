/**
 * PIN redaction at ingress - KATALOG.md §10.3 ("The webhook ingress redacts PIN fields before
 * `inbound_messages.payload` is stored"), §7.2 inbound_messages.payload comment, §8.2 rule 4 (flow_token
 * prefixes `pin:set`, `pin:check:<action>`).
 *
 * Rules:
 *  - A Flow completion (`interactive.nfm_reply`) whose `flow_token` starts with `pin:` has EVERY response
 *    field except `flow_token` replaced by REDACTED.
 *  - In any other Flow response, keys whose name is a PIN/passcode/password segment (`pin`, `new_pin`,
 *    `pin_confirm`, `passcode`, `password`) are replaced, at any depth.
 *  - A `response_json` that is not valid JSON is replaced entirely (it could hold a PIN we cannot locate).
 *  - Free text is NOT redacted: the bot must see 4 typed digits to answer "Don't type your PIN in chat"
 *    and force a PIN change (§10.3).
 *
 * GATE: IDEA-WP-02-3 - once redacted here, the PIN cannot reach the worker that verifies it.
 */

export const REDACTED = '[REDACTED]';

/** Whole-segment match so `shipping_address` or `pinned` never match, but `new_pin` / `pin_confirm` do. */
const PIN_KEY_RE = /(^|[_\-.])(pin|passcode|password|otp)([_\-.]|$)/i;

export const isPinKey = (key: string): boolean => PIN_KEY_RE.test(key);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Redact a parsed Flow response object (returns a new object). */
export function redactFlowResponse(resp: Record<string, unknown>): Record<string, unknown> {
  const token = typeof resp.flow_token === 'string' ? resp.flow_token : '';
  if (token.startsWith('pin:')) {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(resp)) out[k] = k === 'flow_token' ? resp[k] : REDACTED;
    return out;
  }
  return redactPinKeys(resp) as Record<string, unknown>;
}

function redactPinKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(redactPinKeys);
  if (!isRecord(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) out[k] = isPinKey(k) ? REDACTED : redactPinKeys(val);
  return out;
}

/**
 * Redact one raw Meta message object (as found in `value.messages[]`). Defensive: works on any shape,
 * never throws, never mutates the input.
 */
export function redactMessage(raw: unknown): unknown {
  if (!isRecord(raw)) return raw;
  const interactive = raw.interactive;
  if (!isRecord(interactive) || !isRecord(interactive.nfm_reply)) return raw;
  const nfm = interactive.nfm_reply;
  let responseJson: unknown = nfm.response_json;
  if (typeof responseJson === 'string') {
    try {
      const parsed: unknown = JSON.parse(responseJson);
      responseJson = isRecord(parsed) ? JSON.stringify(redactFlowResponse(parsed)) : REDACTED;
    } catch {
      responseJson = REDACTED;
    }
  } else if (isRecord(responseJson)) {
    responseJson = redactFlowResponse(responseJson);
  } else if (responseJson !== undefined) {
    responseJson = REDACTED;
  }
  return { ...raw, interactive: { ...interactive, nfm_reply: { ...nfm, response_json: responseJson } } };
}
