/**
 * Webhook envelope schemas (zod) + normalisation - KATALOG.md §6.4 (Webhook Ingress splits each payload into
 * `messages[]`, `statuses[]` and other fields), §5.1 F13 (order), F28 (BSUIDs), F30-F31, §8.2 (routing inputs),
 * §13.6 rule 4, §13.7.2 (every payload type we accept).
 *
 * Pure: no I/O. Never throws on input - anything it cannot understand is returned in `unparsed` so the
 * ingress can park it (status 'ignored', `error = 'parse_error: ...'`) and still answer 200.
 *
 * Phones: Meta's `wa_id` / `from` / `recipient_id` are already E.164 digits without the plus. They are passed
 * through unchanged; normalisation of human-typed phones is modules/identity's job only (§13.6 rule 2).
 */
import { z } from 'zod';
import type {
  InboundType,
  NormalizedInboundMessage,
  WaDeliveryStatus,
  WaStatusUpdate,
  WaWebhookParseResult,
} from './contract.js';
import { redactFlowResponse, redactMessage } from './redact.js';

// ---------------------------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------------------------

/** Meta sends unix seconds as a string ("1765962000"); accept a number too. 1 s resolution (F30). */
const UnixSeconds = z.union([z.string().regex(/^\d{1,12}$/), z.number().int().nonnegative()]).transform((v) => new Date(Number(v) * 1000));

const Metadata = z.looseObject({
  display_phone_number: z.string().optional(),
  phone_number_id: z.string().min(1),
});

const Contact = z.looseObject({
  wa_id: z.string().optional(),
  user_id: z.string().optional(), // BSUID (F28)
  profile: z.looseObject({ name: z.string().optional() }).optional(),
});

const MetaError = z.looseObject({
  code: z.number().int(),
  title: z.string().optional(),
  message: z.string().optional(),
});

const Context = z.looseObject({ id: z.string().optional(), from: z.string().optional() });

/** Fields every message has. Type-specific requirements are checked in normaliseMessage(). */
const MessageBase = z.looseObject({
  id: z.string().min(1),
  from: z.string().min(1).optional(),
  from_user_id: z.string().min(1).optional(), // BSUID (F28) - field name unverified, GATE: IDEA-WP-02-5
  timestamp: UnixSeconds,
  type: z.string().min(1),
  context: Context.optional(),
  referral: z.record(z.string(), z.unknown()).optional(),
  errors: z.array(MetaError).optional(),
});

const TextBody = z.looseObject({ body: z.string() });
const Media = z.looseObject({
  id: z.string().min(1),
  mime_type: z.string().optional(),
  sha256: z.string().optional(),
  caption: z.string().optional(),
});
const ButtonReply = z.looseObject({ id: z.string().min(1), title: z.string() });
const ListReply = z.looseObject({ id: z.string().min(1), title: z.string(), description: z.string().optional() });
const NfmReply = z.looseObject({
  name: z.string().optional(),
  body: z.string().optional(),
  response_json: z.string(),
});
const Interactive = z.looseObject({
  type: z.string().min(1),
  button_reply: ButtonReply.optional(),
  list_reply: ListReply.optional(),
  nfm_reply: NfmReply.optional(),
});
const TemplateButton = z.looseObject({ payload: z.string().min(1), text: z.string().optional() });
const OrderItem = z.looseObject({
  product_retailer_id: z.string().min(1),
  quantity: z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d{0,5}$/)]).transform(Number),
  currency: z.string().optional(),
});
const Order = z.looseObject({
  catalog_id: z.string().optional(),
  text: z.string().optional(),
  product_items: z.array(OrderItem).min(1),
});

const Status = z.looseObject({
  id: z.string().min(1),
  status: z.enum(['sent', 'delivered', 'read', 'played', 'failed']),
  timestamp: UnixSeconds,
  recipient_id: z.string().optional(),
  recipient_user_id: z.string().optional(),
  pricing: z
    .looseObject({ billable: z.boolean().optional(), category: z.string().optional(), pricing_model: z.string().optional() })
    .optional(),
  errors: z.array(MetaError).optional(),
});

const ChangeValue = z.looseObject({
  messaging_product: z.string().optional(),
  metadata: Metadata.optional(),
  contacts: z.array(Contact).optional(),
  messages: z.array(z.unknown()).optional(),
  statuses: z.array(z.unknown()).optional(),
  errors: z.array(z.unknown()).optional(),
});

const Change = z.looseObject({ field: z.string().min(1), value: z.unknown() });
const Entry = z.looseObject({ id: z.string().optional(), changes: z.array(Change) });
export const WaWebhookEnvelope = z.looseObject({
  object: z.literal('whatsapp_business_account'),
  entry: z.array(Entry),
});

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

const reasonOf = (e: z.ZodError): string =>
  e.issues
    .slice(0, 5)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);

type ContactT = z.infer<typeof Contact>;

function findContact(contacts: ContactT[] | undefined, from: string | undefined, bsuid: string | undefined): ContactT | undefined {
  if (!contacts || contacts.length === 0) return undefined;
  return (
    contacts.find((c) => (from && c.wa_id === from) || (bsuid && c.user_id === bsuid)) ?? (contacts.length === 1 ? contacts[0] : undefined)
  );
}

class MessageShapeError extends Error {}

const SIMPLE_TYPES: Partial<Record<string, InboundType>> = {
  location: 'location',
  audio: 'audio',
  video: 'video',
  document: 'document',
  sticker: 'sticker',
  reaction: 'reaction',
};

/**
 * Normalise one raw `messages[]` item (already redacted). Throws MessageShapeError / ZodError when a
 * known type lacks its required object; unknown types become `unsupported` (the router replies with
 * the menu, §8.2 rule 10) rather than failing.
 */
function normaliseMessage(
  raw: unknown,
  phoneNumberId: string,
  contacts: ContactT[] | undefined,
): NormalizedInboundMessage {
  const m = MessageBase.parse(raw);
  const fromWaId = m.from ?? null;
  const contact = findContact(contacts, m.from, m.from_user_id);
  const fromBsuid = m.from_user_id ?? contact?.user_id ?? null;
  if (!fromWaId && !fromBsuid) throw new MessageShapeError('message has neither from (wa_id) nor a BSUID (F28)');

  const out: NormalizedInboundMessage = {
    waMessageId: m.id,
    phoneNumberId,
    fromWaId,
    fromBsuid,
    profileName: contact?.profile?.name ?? null,
    type: 'unsupported',
    contextWamid: m.context?.id ?? null,
    waTimestamp: m.timestamp,
    raw,
  };
  if (m.referral) out.referral = m.referral;
  if (m.errors?.length) out.errors = m.errors.map((e) => ({ code: e.code, title: e.title, message: e.message }));

  const r = raw as Record<string, unknown>;
  switch (m.type) {
    case 'text': {
      out.type = 'text';
      out.text = TextBody.parse(r.text).body;
      break;
    }
    case 'image': {
      const img = Media.parse(r.image);
      out.type = 'image';
      out.media = { id: img.id, mimeType: img.mime_type, sha256: img.sha256, caption: img.caption };
      if (img.caption !== undefined) out.text = img.caption;
      break;
    }
    case 'interactive': {
      const it = Interactive.parse(r.interactive);
      if (it.type === 'button_reply') {
        if (!it.button_reply) throw new MessageShapeError('interactive.button_reply missing');
        out.type = 'interactive';
        out.interactiveType = 'button_reply';
        out.replyId = it.button_reply.id;
        out.replyTitle = it.button_reply.title;
      } else if (it.type === 'list_reply') {
        if (!it.list_reply) throw new MessageShapeError('interactive.list_reply missing');
        out.type = 'interactive';
        out.interactiveType = 'list_reply';
        out.replyId = it.list_reply.id;
        out.replyTitle = it.list_reply.title;
        if (it.list_reply.description !== undefined) out.replyDescription = it.list_reply.description;
      } else if (it.type === 'nfm_reply') {
        if (!it.nfm_reply) throw new MessageShapeError('interactive.nfm_reply missing');
        let parsed: unknown;
        try {
          parsed = JSON.parse(it.nfm_reply.response_json);
        } catch {
          throw new MessageShapeError('nfm_reply.response_json is not JSON');
        }
        if (!isRecord(parsed)) throw new MessageShapeError('nfm_reply.response_json is not an object');
        const resp = redactFlowResponse(parsed); // idempotent: raw was already redacted
        out.type = 'interactive';
        out.interactiveType = 'nfm_reply';
        out.flowResponse = resp;
        const token = str(resp.flow_token);
        if (token) out.flowToken = token;
      }
      // other interactive subtypes (e.g. call permission replies) stay 'unsupported'
      break;
    }
    case 'button': {
      const b = TemplateButton.parse(r.button);
      out.type = 'button';
      out.replyId = b.payload;
      if (b.text !== undefined) out.replyTitle = b.text;
      break;
    }
    case 'order': {
      const o = Order.parse(r.order);
      out.type = 'order';
      out.order = {
        catalogId: o.catalog_id ?? null,
        text: o.text ?? null,
        items: o.product_items.map((i) => ({ productRetailerId: i.product_retailer_id, quantity: i.quantity, currency: i.currency ?? null })),
      };
      break;
    }
    default: {
      const simple = SIMPLE_TYPES[m.type];
      if (simple) {
        out.type = simple;
        const media = isRecord(r[m.type]) ? (r[m.type] as Record<string, unknown>) : undefined;
        const id = str(media?.id);
        if (id && simple !== 'location' && simple !== 'reaction') {
          out.media = { id, mimeType: str(media?.mime_type) ?? undefined, sha256: str(media?.sha256) ?? undefined, caption: str(media?.caption) ?? undefined };
          if (out.media.caption) out.text = out.media.caption;
        }
      }
      // 'unsupported', 'system', 'contacts', unknown future types -> 'unsupported'
    }
  }
  return out;
}

function normaliseStatus(raw: unknown, phoneNumberId: string): WaStatusUpdate {
  const s = Status.parse(raw);
  const u: WaStatusUpdate = {
    waMessageId: s.id,
    phoneNumberId,
    recipientWaId: s.recipient_id ?? null,
    recipientBsuid: s.recipient_user_id ?? null,
    status: s.status as WaDeliveryStatus,
    timestamp: s.timestamp,
  };
  if (s.pricing) u.pricing = { billable: s.pricing.billable, category: s.pricing.category, pricingModel: s.pricing.pricing_model };
  if (s.errors?.length) u.errors = s.errors.map((e) => ({ code: e.code, title: e.title, message: e.message }));
  return u;
}

const errMsg = (e: unknown): string => (e instanceof z.ZodError ? reasonOf(e) : e instanceof Error ? e.message : String(e));

// ---------------------------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------------------------

/** Parse a verified webhook body into messages + statuses. Never throws. */
export function parseWebhook(body: unknown): WaWebhookParseResult {
  const result: WaWebhookParseResult = { messages: [], statuses: [], unparsed: [] };
  const env = WaWebhookEnvelope.safeParse(body);
  if (!env.success) {
    result.unparsed.push({ kind: 'envelope', reason: reasonOf(env.error), raw: body });
    return result;
  }
  for (const entry of env.data.entry) {
    for (const change of entry.changes) {
      const pnidGuess = isRecord(change.value) && isRecord(change.value.metadata) ? str(change.value.metadata.phone_number_id) : null;
      if (change.field !== 'messages') {
        // template_category_update, message_template_status_update, account_update, smb_message_echoes, ...
        result.unparsed.push({ kind: 'field', field: change.field, phoneNumberId: pnidGuess, reason: null, raw: change.value });
        continue;
      }
      const v = ChangeValue.safeParse(change.value);
      if (!v.success || !v.data.metadata) {
        const reason = v.success ? 'metadata.phone_number_id missing' : reasonOf(v.error);
        result.unparsed.push({ kind: 'field', field: 'messages', phoneNumberId: pnidGuess, reason, raw: redactValue(change.value) });
        continue;
      }
      const value = v.data;
      const phoneNumberId = value.metadata!.phone_number_id;
      for (const rawMsg of value.messages ?? []) {
        const redacted = redactMessage(rawMsg);
        try {
          result.messages.push(normaliseMessage(redacted, phoneNumberId, value.contacts));
        } catch (e) {
          const rec = isRecord(redacted) ? redacted : {};
          result.unparsed.push({
            kind: 'message',
            waMessageId: str(rec.id),
            phoneNumberId,
            messageType: str(rec.type),
            reason: errMsg(e),
            raw: redacted,
          });
        }
      }
      for (const rawSt of value.statuses ?? []) {
        try {
          result.statuses.push(normaliseStatus(rawSt, phoneNumberId));
        } catch (e) {
          result.unparsed.push({ kind: 'status', waMessageId: isRecord(rawSt) ? str(rawSt.id) : null, phoneNumberId, reason: errMsg(e), raw: rawSt });
        }
      }
      if (value.errors?.length) {
        result.unparsed.push({ kind: 'field', field: 'messages.errors', phoneNumberId, reason: 'webhook-level errors', raw: value.errors });
      }
    }
  }
  return result;
}

/** Redact every message inside an unparseable `messages` change value before it is parked. */
function redactValue(value: unknown): unknown {
  if (!isRecord(value) || !Array.isArray(value.messages)) return value;
  return { ...value, messages: value.messages.map(redactMessage) };
}

/**
 * Rebuild the NormalizedInboundMessage from a stored inbound_messages row (for the inbound worker, WP-04,
 * and the requeue sweeper). `payload` is the redacted message object plus the `_katalog` ingress note.
 * GATE: IDEA-WP-02-2
 */
export function normalizeStoredInbound(row: {
  id: string;
  phone_number_id: string;
  payload: unknown;
}): NormalizedInboundMessage {
  const payload = isRecord(row.payload) ? { ...row.payload } : {};
  const note = isRecord(payload[INGRESS_NOTE_KEY]) ? (payload[INGRESS_NOTE_KEY] as Record<string, unknown>) : {};
  delete payload[INGRESS_NOTE_KEY];
  const contacts: ContactT[] = [];
  if (note.profile_name !== undefined || note.contact_wa_id !== undefined || note.contact_user_id !== undefined) {
    contacts.push({
      wa_id: str(note.contact_wa_id) ?? undefined,
      user_id: str(note.contact_user_id) ?? undefined,
      profile: { name: str(note.profile_name) ?? undefined },
    });
  }
  const msg = normaliseMessage(payload, row.phone_number_id, contacts);
  msg.inboundId = row.id;
  const traceId = str(note.trace_id);
  if (traceId) msg.traceId = traceId;
  return msg;
}

/** Key under which ingress records what is not in the message object itself (contact, trace id). */
export const INGRESS_NOTE_KEY = '_katalog';

