/**
 * Payload -> Graph API `/messages` body (pure). KATALOG.md §5.1 F9-F11 (reply buttons, lists, CTA URL),
 * F15 (Flows), §8.7 (templates), §8.3 rule 2 (image header + body + buttons in ONE message).
 *
 * The returned object is the message part of the request (`type` + the type object). The transport adds
 * `messaging_product`, `recipient_type` and the recipient (TransportMessage.body).
 */
import type { MessageHeader, OutboundPayload } from './contract.js';

export type GraphBody = Record<string, unknown>;

/** Resolves an object-storage key (`product_images.image_key`) to a public https URL. */
export type MediaUrlResolver = (imageKey: string) => string;

/** Graph Flow message version for interactive flow messages. */
export const FLOW_MESSAGE_VERSION = '3';

function imageObject(h: { imageKey?: string; mediaId?: string; link?: string }, mediaUrl: MediaUrlResolver): Record<string, string> {
  if (h.mediaId) return { id: h.mediaId };
  if (h.link) return { link: h.link };
  if (h.imageKey) return { link: mediaUrl(h.imageKey) };
  throw new Error('image needs imageKey, mediaId or link');
}

function header(h: MessageHeader | undefined, mediaUrl: MediaUrlResolver): Record<string, unknown> | undefined {
  if (!h) return undefined;
  if (h.type === 'text') return { type: 'text', text: h.text };
  return { type: 'image', image: imageObject(h as { imageKey?: string; mediaId?: string; link?: string }, mediaUrl) };
}

const withOptional = (o: Record<string, unknown>): Record<string, unknown> => {
  for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
  return o;
};

export function renderGraphBody(payload: OutboundPayload, mediaUrl: MediaUrlResolver): GraphBody {
  switch (payload.kind) {
    case 'text':
      return { type: 'text', text: { body: payload.body, preview_url: payload.previewUrl ?? false } };
    case 'image':
      return { type: 'image', image: withOptional({ ...imageObject(payload, mediaUrl), caption: payload.caption }) };
    case 'buttons':
      return {
        type: 'interactive',
        interactive: withOptional({
          type: 'button',
          header: header(payload.header, mediaUrl),
          body: { text: payload.body },
          footer: payload.footer ? { text: payload.footer } : undefined,
          action: { buttons: payload.buttons.map((b) => ({ type: 'reply', reply: { id: b.id, title: b.title } })) },
        }),
      };
    case 'list':
      return {
        type: 'interactive',
        interactive: withOptional({
          type: 'list',
          header: payload.header ? { type: 'text', text: payload.header } : undefined,
          body: { text: payload.body },
          footer: payload.footer ? { text: payload.footer } : undefined,
          action: {
            button: payload.buttonText,
            sections: payload.sections.map((s) =>
              withOptional({
                title: s.title,
                rows: s.rows.map((r) => withOptional({ id: r.id, title: r.title, description: r.description })),
              }),
            ),
          },
        }),
      };
    case 'cta_url':
      return {
        type: 'interactive',
        interactive: withOptional({
          type: 'cta_url',
          header: header(payload.header, mediaUrl),
          body: { text: payload.body },
          footer: payload.footer ? { text: payload.footer } : undefined,
          action: { name: 'cta_url', parameters: { display_text: payload.buttonText, url: payload.url } },
        }),
      };
    case 'flow':
      return {
        type: 'interactive',
        interactive: withOptional({
          type: 'flow',
          header: payload.header ? { type: 'text', text: payload.header } : undefined,
          body: { text: payload.body },
          footer: payload.footer ? { text: payload.footer } : undefined,
          action: {
            name: 'flow',
            parameters: withOptional({
              flow_message_version: FLOW_MESSAGE_VERSION,
              flow_token: payload.flowToken,
              flow_id: payload.flowId,
              flow_cta: payload.cta,
              flow_action: 'navigate',
              // MVP static Flows: data goes in at send time (F16). ⚠️ Verify in F16 (owned by the Flows WP).
              flow_action_payload: payload.screen ? withOptional({ screen: payload.screen, data: payload.data }) : undefined,
            }),
          },
        }),
      };
    case 'template':
      return { type: 'template', template: { name: payload.name, language: { code: payload.language }, components: payload.components } };
  }
}

/**
 * Prepend a line to the visible body of a session message (used for "While you were away:" on deferred
 * messages, §8.9, and "Sorry for the delay 🙏", §6.9). Returns null if the kind has no body (image without
 * caption, template).
 */
export function prependToBody(payload: OutboundPayload, line: string): OutboundPayload | null {
  switch (payload.kind) {
    case 'text':
    case 'buttons':
    case 'list':
    case 'cta_url':
    case 'flow':
      return { ...payload, body: `${line}\n${payload.body}` };
    case 'image':
      return payload.caption ? { ...payload, caption: `${line}\n${payload.caption}` } : null;
    case 'template':
      return null;
  }
}
