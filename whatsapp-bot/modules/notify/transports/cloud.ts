/**
 * CloudApiTransport - the Graph API messages client (KATALOG.md §13.7.3 "WhatsAppTransport ... two
 * implementations: CloudApiTransport (real) and SimTransport"). POST /{phone-number-id}/messages.
 *
 * Only modules/notify may use it (§13.3 rule 3, §13.6 rule 5). It is NOT exported from
 * modules/notify/index.ts: outside code gets a transport only through `createTransport(config)`, and
 * ESLint additionally restricts these names on `@katalog/wa` and `@katalog/notify`.
 *
 * Responses are validated with zod. Errors become TransportError(httpStatus, metaCode); classification into
 * actions happens in modules/wa/errors.ts.
 */
import { request, type Dispatcher } from 'undici';
import { z } from 'zod';
import { TransportError, type Transport, type TransportMessage } from '../contract.js';

export const GRAPH_BASE_URL = 'https://graph.facebook.com';

/** Success: `{ messaging_product, contacts: [{ input, wa_id }], messages: [{ id, message_status? }] }`. */
export const GraphSendResponse = z.looseObject({
  messaging_product: z.literal('whatsapp'),
  contacts: z.array(z.looseObject({ input: z.string().optional(), wa_id: z.string().optional() })).optional(),
  messages: z.array(z.looseObject({ id: z.string().min(1), message_status: z.string().optional() })).min(1),
});

/** Error: `{ error: { message, type, code, error_subcode?, error_data?: { details }, fbtrace_id } }`. */
export const GraphErrorResponse = z.looseObject({
  error: z.looseObject({
    message: z.string().optional(),
    type: z.string().optional(),
    code: z.number().int(),
    error_subcode: z.number().int().optional(),
    error_data: z.looseObject({ details: z.string().optional() }).optional(),
    fbtrace_id: z.string().optional(),
  }),
});

export interface CloudApiTransportOptions {
  graphVersion: string; // e.g. v21.0 (pinned, §13.5)
  accessToken: string;
  baseUrl?: string;
  /** Per-request timeout (headers + body). */
  timeoutMs?: number;
  /** undici dispatcher (tests inject a MockAgent). */
  dispatcher?: Dispatcher;
}

/**
 * Graph recipient fields. A BSUID-only customer (F28) is addressed with `recipient`.
 * ⚠️ The field name for sending to a BSUID is not in the spec. GATE: IDEA-WP-03-6
 */
export function recipientFields(to: TransportMessage['to']): Record<string, string> {
  if (to.waId) return { to: to.waId };
  if (to.bsuid) return { recipient: to.bsuid };
  throw new TransportError('message has no recipient', null, null);
}

export class CloudApiTransport implements Transport {
  readonly name = 'cloud' as const;
  readonly #o: Required<Omit<CloudApiTransportOptions, 'dispatcher'>> & { dispatcher?: Dispatcher };

  constructor(opts: CloudApiTransportOptions) {
    this.#o = { baseUrl: GRAPH_BASE_URL, timeoutMs: 15_000, ...opts };
  }

  async send(msg: TransportMessage): Promise<{ waMessageId: string }> {
    const url = `${this.#o.baseUrl}/${this.#o.graphVersion}/${encodeURIComponent(msg.phoneNumberId)}/messages`;
    const body = JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...recipientFields(msg.to), ...msg.body });
    let statusCode: number;
    let text: string;
    try {
      const res = await request(url, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.#o.accessToken}`, 'content-type': 'application/json' },
        body,
        headersTimeout: this.#o.timeoutMs,
        bodyTimeout: this.#o.timeoutMs,
        signal: AbortSignal.timeout(this.#o.timeoutMs),
        ...(this.#o.dispatcher ? { dispatcher: this.#o.dispatcher } : {}),
      });
      statusCode = res.statusCode;
      text = await res.body.text();
    } catch (err) {
      // Timeouts, resets, DNS: no response -> retryable (classified as transient).
      throw new TransportError(`graph request failed: ${err instanceof Error ? err.name : 'error'}`, null, null);
    }

    let json: unknown = undefined;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      /* non-JSON body: handled below */
    }
    if (statusCode >= 200 && statusCode < 300) {
      const ok = GraphSendResponse.safeParse(json);
      if (!ok.success) throw new TransportError('graph returned an unexpected success body', statusCode, null);
      return { waMessageId: ok.data.messages[0]!.id };
    }
    const err = GraphErrorResponse.safeParse(json);
    if (err.success) {
      const e = err.data.error;
      throw new TransportError(`graph error ${e.code}${e.error_subcode ? `/${e.error_subcode}` : ''}: ${e.message ?? e.type ?? 'unknown'}`, statusCode, e.code);
    }
    throw new TransportError(`graph HTTP ${statusCode}`, statusCode, null);
  }
}

export const createCloudApiTransport = (opts: CloudApiTransportOptions): CloudApiTransport => new CloudApiTransport(opts);
