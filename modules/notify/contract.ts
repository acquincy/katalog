/**
 * modules/notify contract - KATALOG.md §6.6 (outbound sender), §13.6 rule 5 ("All outbound messages go
 * through one sender"), §13.7.3 (WhatsAppTransport: CloudApiTransport | SimTransport).
 *
 * `send()` is the ONLY way to message anyone. It: writes an outbound_messages row (unique idempotency
 * key), decides session vs template from the customer-service window (or defers/drops), passes the
 * per-number token bucket and per-recipient pacing, calls the transport with retries for retryable
 * errors only, and records the wamid + later statuses/pricing.
 *
 * Owner: WP-03. Defined by WP-01 so callers compile; replace the placeholder, keep the shapes.
 */
import { NotImplementedError, type Tx } from '@katalog/platform';

export type OutboundKind = 'text' | 'buttons' | 'list' | 'image' | 'template' | 'flow' | 'cta_url';

/** Reply button (max 3 per message; title <= 20 chars, §13.6 rule 12; id per §8.4 grammar). */
export interface ReplyButton {
  id: string;
  title: string;
}

export interface ListRow {
  id: string;
  title: string; // <= 24
  description?: string; // <= 72
}

/** Text header, or an image by object-storage key (resolved to a public URL), Meta media id, or URL. */
export type MessageHeader =
  | { type: 'text'; text: string }
  | { type: 'image'; imageKey: string }
  | { type: 'image'; mediaId: string }
  | { type: 'image'; link: string };

export type OutboundPayload =
  | { kind: 'text'; body: string; previewUrl?: boolean }
  | { kind: 'buttons'; body: string; header?: MessageHeader; footer?: string; buttons: ReplyButton[] }
  | { kind: 'list'; body: string; buttonText: string; header?: string; footer?: string; sections: Array<{ title?: string; rows: ListRow[] }> }
  | { kind: 'image'; imageKey?: string; mediaId?: string; link?: string; caption?: string }
  | { kind: 'template'; name: string; language: string; components: unknown[] }
  | { kind: 'flow'; flowId: string; flowToken: string; cta: string; body: string; header?: string; footer?: string; screen?: string; data?: Record<string, unknown> }
  /** CTA URL message (F11): one URL button, label <= 20. Added by WP-03 (the transport supports it). */
  | { kind: 'cta_url'; body: string; buttonText: string; url: string; header?: MessageHeader; footer?: string };

/** Conversation context the sender needs for the 24-hour window decision (§6.6 decide()). */
export interface ConversationContext {
  conversationId?: string;
  windowExpiresAt?: Date | null;
  language?: string;
  /** Model B: seller typing manually -> bot silent until this time. */
  humanTakeoverUntil?: Date | null;
}

/** An outbound intent. Every message to anyone starts as one of these. */
export interface OutboundRequest {
  /** Recipient: E.164 without plus and/or BSUID. At least one is required. */
  to: { waId?: string | null; bsuid?: string | null };
  /** Sending number (phone_number_id). Defaults to the Model A Katalog number. */
  phoneNumberId?: string;
  kind: OutboundKind;
  /** Business intent, stored in outbound_messages.intent: 'product_card', 'order_card', 'payment_details', ... */
  intent: string;
  payload: OutboundPayload;
  /** `<aggregate>:<intent>:<version>`, e.g. `KT-4821:payment_details:v1` (§7.6). A retry re-sends the same row. */
  idempotencyKey: string;
  /** NULL/undefined for platform messages (onboarding, help). */
  shopId?: string | null;
  conversation?: ConversationContext;
  /** If the window is closed and no template fits: critical -> defer until the user writes; else drop. */
  critical?: boolean;
  /** Template to use when the window is closed (name registered in /templates, APPROVED). */
  templateFallback?: { name: string; language: string; components: unknown[] };
  traceId?: string;
}

export type SendOutcome = 'queued' | 'sent' | 'deferred' | 'dropped' | 'duplicate';

export interface SendResult {
  outcome: SendOutcome;
  outboundMessageId?: string; // outbound_messages.id
  waMessageId?: string;
  mode?: 'session' | 'template';
}

/** A message as handed to a transport: Graph API `/messages` JSON body (minus messaging_product). */
export interface TransportMessage {
  phoneNumberId: string;
  to: { waId?: string | null; bsuid?: string | null };
  body: Record<string, unknown>;
  idempotencyKey: string;
}

export class TransportError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number | null,
    readonly metaCode: number | null,
  ) {
    super(message);
    this.name = 'TransportError';
  }
}

/**
 * Where messages physically go (§13.7.3 `WhatsAppTransport`): CloudApiTransport (Graph API, only
 * importable inside modules/notify) or SimTransport (posts to the simulator). APP_ENV=prod refuses sim.
 */
export interface Transport {
  readonly name: 'cloud' | 'sim' | 'memory';
  /** Returns Meta's wamid. Throws TransportError with Meta's error code on failure. */
  send(msg: TransportMessage): Promise<{ waMessageId: string }>;
}
export type WhatsAppTransport = Transport;

/** Test transport that records everything it is given. */
export class RecordingTransport implements Transport {
  readonly name = 'memory' as const;
  readonly sent: TransportMessage[] = [];
  #n = 0;
  async send(msg: TransportMessage): Promise<{ waMessageId: string }> {
    this.sent.push(structuredClone(msg));
    return { waMessageId: `wamid.TEST${String(++this.#n).padStart(6, '0')}` };
  }
}

/**
 * Options for `send`. Pass `tx` when calling from inside a transaction (e.g. the conversation handler's
 * locked transaction, §13.6 rule 6): the outbound row is written in that transaction and the window is read
 * through it. On PGlite there is only one connection, so using the root `db` inside a transaction would
 * deadlock - always pass `tx` there.
 */
export interface SendOptions {
  tx?: Tx;
}

export interface Notifier {
  send(req: OutboundRequest, opts?: SendOptions): Promise<SendResult>;
}

let current: Notifier | null = null;

/** Wire the process-wide notifier (apps/* at startup, tests in beforeEach). */
export function setNotifier(n: Notifier | null): void {
  current = n;
}

/** The one sender (§13.6 rule 5). */
export function send(req: OutboundRequest, opts?: SendOptions): Promise<SendResult> {
  if (!current) return Promise.reject(new NotImplementedError('notify.send', 'WP-03'));
  return current.send(req, opts);
}
