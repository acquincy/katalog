/**
 * modules/wa contract - KATALOG.md §6.5 (wa: Cloud API client, webhook schemas (zod), signature verify,
 * message builders, error codes), §6.9, §13.6 rules 4 and 14.
 *
 * Owner: WP-02 (ingress: parse + statuses) and WP-03 (errors.ts, client used only by notify).
 * Defined by WP-01 so apps/web and the worker compile; replace the placeholders, keep the shapes
 * (changing a shape = update CONTRACTS.md in the same change).
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Inbound message types we accept (§13.7.2 fixture list). */
export type InboundType =
  | 'text'
  | 'image'
  | 'interactive' // button_reply | list_reply | nfm_reply (Flow completion)
  | 'button' // template quick reply
  | 'order' // multi-product cart (Stage 2)
  | 'location'
  | 'audio'
  | 'video'
  | 'document'
  | 'sticker'
  | 'reaction'
  | 'unsupported';

/**
 * One inbound user message, normalised from Meta's webhook envelope. Phones are E.164 without plus
 * (`2348031234567`); either `fromWaId` or `fromBsuid` is present (username users may hide the phone, F28).
 */
export interface NormalizedInboundMessage {
  waMessageId: string; // dedupe key (inbound_messages.wa_message_id, F30)
  phoneNumberId: string; // the Katalog/seller number that received it
  fromWaId: string | null;
  fromBsuid: string | null;
  profileName: string | null; // untrusted display only
  type: InboundType;
  text?: string; // text body or image caption
  /** interactive.button_reply / list_reply id, or template quick-reply payload (§8.4 grammar). */
  replyId?: string;
  replyTitle?: string;
  /** list_reply row description (WP-02, additive). */
  replyDescription?: string;
  /** Which interactive reply this is when type === 'interactive' (WP-02, additive). */
  interactiveType?: 'button_reply' | 'list_reply' | 'nfm_reply';
  /** interactive.nfm_reply response_json (Flow completion), parsed, PIN fields redacted (§10.3). */
  flowResponse?: Record<string, unknown>;
  /** flowResponse.flow_token, e.g. `chk:KT-4821`, `pin:set` (§8.2 rule 4) (WP-02, additive). */
  flowToken?: string;
  /**
   * Native cart (`type: 'order'`, F13, Stage 2). `item_price` is deliberately NOT carried: we re-price from
   * our DB (F13) and floats never touch money (§13.6 rule 1). It stays in `raw` for audit. (WP-02, additive)
   */
  order?: { catalogId: string | null; text: string | null; items: Array<{ productRetailerId: string; quantity: number; currency: string | null }> };
  /** Message-level errors Meta attaches to `unsupported` messages (WP-02, additive). */
  errors?: Array<{ code: number; title?: string; message?: string }>;
  media?: { id: string; mimeType?: string; sha256?: string; caption?: string };
  contextWamid: string | null; // message being replied to
  /** Click-to-WhatsApp / referral data if present (entry point attribution). */
  referral?: Record<string, unknown>;
  waTimestamp: Date; // 1 s resolution; tiebreaker only (§6.9)
  /** inbound_messages.id once stored. */
  inboundId?: string;
  traceId?: string;
  raw: unknown; // the message object (PIN fields redacted at ingress)
}

export type WaDeliveryStatus = 'sent' | 'delivered' | 'read' | 'played' | 'failed';

/** Status callback for an outbound message (§6.9 forward-only merge). */
export interface WaStatusUpdate {
  waMessageId: string;
  phoneNumberId: string;
  recipientWaId: string | null;
  /** BSUID of the recipient when Meta sends one (F28) (WP-02, additive). */
  recipientBsuid?: string | null;
  status: WaDeliveryStatus;
  timestamp: Date;
  pricing?: { billable?: boolean; category?: string; pricingModel?: string };
  errors?: Array<{ code: number; title?: string; message?: string }>;
}

/** §6.9: rank: queued 0, sent 1, delivered 2, read 3, played 3, failed 9. */
export const STATUS_RANK: Record<WaDeliveryStatus | 'queued', number> = {
  queued: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  played: 3,
  failed: 9,
};

/** Short alias used by WP-02's task text; identical to NormalizedInboundMessage. */
export type NormalizedInbound = NormalizedInboundMessage;

/**
 * Anything in a verified webhook that did not become a NormalizedInboundMessage or WaStatusUpdate.
 * Persisted to inbound_messages as a parked row (status 'ignored') and answered 200 (§13.6 rule 4,
 * §13.7.2 "a parse failure parked in inbound_messages"). GATE: IDEA-WP-02-1
 *  - envelope: the body is not a WhatsApp Business Account webhook at all
 *  - field:    a change with a field other than `messages` (template_category_update, account_update, ...)
 *              or webhook-level `value.errors`
 *  - message:  a `messages[]` item that failed its schema (kept under its real wamid)
 *  - status:   a `statuses[]` item that failed its schema
 */
export type UnparsedItem =
  | { kind: 'envelope'; reason: string; raw: unknown }
  | { kind: 'field'; field: string; phoneNumberId: string | null; reason: string | null; raw: unknown }
  | { kind: 'message'; waMessageId: string | null; phoneNumberId: string | null; messageType: string | null; reason: string; raw: unknown }
  | { kind: 'status'; waMessageId: string | null; phoneNumberId: string | null; reason: string; raw: unknown };

export interface WaWebhookParseResult {
  messages: NormalizedInboundMessage[];
  statuses: WaStatusUpdate[];
  /** Entries we could not parse; stored and answered 200 (§13.6 rule 4). */
  unparsed: UnparsedItem[];
}

/** Actions for Meta error codes (§13.6 rule 14). The code -> action table lives in errors.ts (WP-03). */
export type WaErrorAction = 'retry_with_backoff' | 'switch_to_template' | 'drop_and_alert' | 'pause_number';

/**
 * Verify `X-Hub-Signature-256: sha256=<hex>` over the RAW request body with the app secret
 * (§13.6 rule 4: `crypto.timingSafeEqual` on equal-length buffers). Never throws.
 */
export function verifySignature(rawBody: Buffer, signatureHeader: string | string[] | undefined, appSecret: string): boolean {
  if (typeof signatureHeader !== 'string' || !signatureHeader.startsWith('sha256=')) return false;
  const given = Buffer.from(signatureHeader.slice('sha256='.length), 'hex');
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  if (given.length !== expected.length) return false;
  return timingSafeEqual(given, expected);
}

/** Build the header value a request from Meta would carry (simulator + tests, §13.7.3). */
export function signBody(rawBody: Buffer | string, appSecret: string): string {
  return `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;
}

// parseWebhook(body: unknown): WaWebhookParseResult - implemented in parse.ts (WP-02) and exported from
// index.ts (kept out of this file to avoid a contract.ts <-> parse.ts import cycle).
