/**
 * Simulator inbound side - KATALOG.md §13.7.3 ("builds inbound webhooks in the exact Meta envelope shape and
 * signs them, so the real ingress path (signature check, dedupe, queue) is exercised every time"), §12.9
 * (FakeMeta inbound generator), §5.1 F30 (X-Hub-Signature-256 over the raw body).
 *
 * Shapes follow Meta's `messages` webhook (entry[].changes[].value with metadata, contacts, messages) and
 * the fixture types WP-02 parses: text, interactive.button_reply, interactive.list_reply, button (template
 * quick reply).
 */
import { signBody } from '@katalog/wa';
import { newId } from '@katalog/platform';

export interface SimNumber {
  /** Business account id (`entry[].id`). */
  wabaId: string;
  /** The Katalog number that receives the message (`metadata.phone_number_id`). */
  phoneNumberId: string;
  displayPhoneNumber?: string;
}

export interface SimUser {
  waId: string; // E.164 without plus
  name: string;
  bsuid?: string;
}

/** Inbound wamid for simulated user messages. */
export const newInboundWamid = (): string => `wamid.SIMIN${newId().replace(/-/g, '')}`;

const unixSeconds = (d: Date): string => String(Math.floor(d.getTime() / 1000));

type Msg = Record<string, unknown>;

function base(from: SimUser, at: Date, id: string, contextWamid?: string, displayPhone?: string): Msg {
  const m: Msg = { from: from.waId, id, timestamp: unixSeconds(at) };
  if (contextWamid) m.context = { from: displayPhone ?? '15550000000', id: contextWamid };
  return m;
}

export function textMessage(from: SimUser, text: string, opts: { at?: Date; id?: string } = {}): Msg {
  return { ...base(from, opts.at ?? new Date(), opts.id ?? newInboundWamid()), type: 'text', text: { body: text } };
}

export function buttonReplyMessage(from: SimUser, reply: { id: string; title: string }, contextWamid: string, opts: { at?: Date; id?: string } = {}): Msg {
  return {
    ...base(from, opts.at ?? new Date(), opts.id ?? newInboundWamid(), contextWamid),
    type: 'interactive',
    interactive: { type: 'button_reply', button_reply: { id: reply.id, title: reply.title } },
  };
}

export function listReplyMessage(
  from: SimUser,
  reply: { id: string; title: string; description?: string },
  contextWamid: string,
  opts: { at?: Date; id?: string } = {},
): Msg {
  return {
    ...base(from, opts.at ?? new Date(), opts.id ?? newInboundWamid(), contextWamid),
    type: 'interactive',
    interactive: { type: 'list_reply', list_reply: { ...reply } },
  };
}

/** A tap on a template quick-reply button (`type: "button"`). */
export function templateButtonMessage(from: SimUser, button: { payload: string; text: string }, contextWamid: string, opts: { at?: Date; id?: string } = {}): Msg {
  return { ...base(from, opts.at ?? new Date(), opts.id ?? newInboundWamid(), contextWamid), type: 'button', button: { payload: button.payload, text: button.text } };
}

/** Wrap message(s) from one user in Meta's webhook envelope. */
export function inboundEnvelope(num: SimNumber, from: SimUser, messages: Msg[]): Record<string, unknown> {
  const contact: Record<string, unknown> = { profile: { name: from.name }, wa_id: from.waId };
  if (from.bsuid) contact.user_id = from.bsuid;
  return {
    object: 'whatsapp_business_account',
    entry: [
      {
        id: num.wabaId,
        changes: [
          {
            field: 'messages',
            value: {
              messaging_product: 'whatsapp',
              metadata: { display_phone_number: num.displayPhoneNumber ?? '15550000000', phone_number_id: num.phoneNumberId },
              contacts: [contact],
              messages,
            },
          },
        ],
      },
    ],
  };
}

export interface SignedRequest {
  body: string;
  headers: Record<string, string>;
}

/** Serialise and sign exactly like Meta: HMAC-SHA256 of the raw bytes with the app secret. */
export function signEnvelope(envelope: unknown, appSecret: string): SignedRequest {
  const body = JSON.stringify(envelope);
  return { body, headers: { 'content-type': 'application/json', 'x-hub-signature-256': signBody(body, appSecret) } };
}

/** POST a signed webhook to the local web server. Returns the HTTP status. */
export async function postWebhook(url: string, req: SignedRequest, fetchImpl: typeof fetch = fetch): Promise<number> {
  const res = await fetchImpl(url, { method: 'POST', headers: req.headers, body: req.body });
  await res.arrayBuffer().catch(() => undefined);
  return res.status;
}
