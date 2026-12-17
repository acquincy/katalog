/**
 * Outbound payload validation - WhatsApp limits (KATALOG.md §5.1 F9-F11, F33), message rules (§8.3 rule 6:
 * "fit the limits by construction") and the button/Flow ID grammar (§8.4, lines 2676-2699).
 *
 * A violation is a programming error in the caller (copy or composer), so `send()` throws
 * OutboundValidationError before anything is stored or sent.
 */
import { COPY_LIMITS, copyLength } from '@katalog/copy';
import type { ListRow, MessageHeader, OutboundPayload, OutboundRequest, ReplyButton } from './contract.js';

export class OutboundValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`invalid outbound message: ${problems.join('; ')}`);
    this.name = 'OutboundValidationError';
  }
}

/** §8.4 prefixes (button / list-row ids and template quick-reply payloads). */
export const INTERACTIVE_ID_PREFIXES = ['prd', 'var', 'qty', 'cart', 'shop', 'rate', 'pay', 'ord', 'dec', 'prod', 'pe', 'sp', 'sel', 'onb', 'cmd', 'nav'] as const;
/** Flow tokens (§8.5: `flow_token=chk:KT-4821`, `pin:set`, `pin:check:<action>`). */
export const FLOW_TOKEN_PREFIXES = ['chk', 'pin'] as const;

const SEGMENT = '[A-Za-z0-9._-]+';
/**
 * `<domain>:<action>:<ref>[:<arg>]` - ASCII, case-sensitive, <= 64 chars (§8.4). The catalogue also uses
 * two-segment ids (`nav:menu`, `sel:products`) and ref-first ids (`var:AMK-P12:V2`, `dec:KT-4821:oos`), so
 * the check is: a known prefix followed by 1-4 segments of [A-Za-z0-9._-].
 */
const idRe = (prefixes: readonly string[]) => new RegExp(`^(?:${prefixes.join('|')}):${SEGMENT}(?::${SEGMENT}){0,3}$`);
export const INTERACTIVE_ID_RE = idRe(INTERACTIVE_ID_PREFIXES);
export const FLOW_TOKEN_RE = idRe(FLOW_TOKEN_PREFIXES);

export function isInteractiveId(id: string): boolean {
  return id.length <= COPY_LIMITS.interactiveId && INTERACTIVE_ID_RE.test(id);
}
export function isFlowToken(token: string): boolean {
  return token.length <= COPY_LIMITS.interactiveId && FLOW_TOKEN_RE.test(token);
}

/** E.164 without plus (§13.6 rule 2) - format check only; normalisation is modules/identity's job. */
export const WA_ID_RE = /^[1-9][0-9]{7,14}$/;

const TEMPLATE_NAME_RE = /^[a-z0-9_]{1,512}$/;

class Problems {
  readonly list: string[] = [];
  len(what: string, value: string | undefined, max: number): void {
    if (value === undefined) return;
    if (value.trim().length === 0) this.list.push(`${what} is empty`);
    else if (copyLength(value) > max) this.list.push(`${what} is ${copyLength(value)} chars (max ${max})`);
  }
  check(ok: boolean, msg: string): void {
    if (!ok) this.list.push(msg);
  }
}

function header(p: Problems, h: MessageHeader | undefined): void {
  if (!h) return;
  if (h.type === 'text') p.len('header text', h.text, COPY_LIMITS.headerText);
  else if ('link' in h) p.check(/^https?:\/\//.test(h.link), 'image header link must be an http(s) URL');
  else if ('imageKey' in h) p.check(h.imageKey.length > 0, 'image header key is empty');
  else p.check(h.mediaId.length > 0, 'image header media id is empty');
}

function buttons(p: Problems, bs: ReplyButton[]): void {
  p.check(bs.length >= 1 && bs.length <= COPY_LIMITS.maxButtons, `reply buttons: ${bs.length} given (1-${COPY_LIMITS.maxButtons}, F9)`);
  const titles = new Set<string>();
  const ids = new Set<string>();
  for (const b of bs) {
    p.len(`button "${b.title}" title`, b.title, COPY_LIMITS.buttonTitle);
    p.check(isInteractiveId(b.id), `button id "${b.id}" does not follow the §8.4 grammar`);
    p.check(!titles.has(b.title), `button titles must be unique ("${b.title}")`);
    p.check(!ids.has(b.id), `button ids must be unique ("${b.id}")`);
    titles.add(b.title);
    ids.add(b.id);
  }
}

function rows(p: Problems, sections: Array<{ title?: string; rows: ListRow[] }>): void {
  p.check(sections.length >= 1 && sections.length <= COPY_LIMITS.maxListSections, `list sections: ${sections.length} given (1-10, F10)`);
  const all = sections.flatMap((s) => s.rows);
  p.check(all.length >= 1 && all.length <= COPY_LIMITS.maxListRows, `list rows: ${all.length} given (1-10 in total, F10)`);
  if (sections.length > 1) for (const s of sections) p.check(!!s.title, 'every section needs a title when there are several');
  for (const s of sections) p.len('section title', s.title, COPY_LIMITS.listRowTitle);
  const ids = new Set<string>();
  for (const r of all) {
    p.len(`row "${r.title}" title`, r.title, COPY_LIMITS.listRowTitle);
    p.len(`row "${r.title}" description`, r.description, COPY_LIMITS.listRowDescription);
    p.check(isInteractiveId(r.id), `row id "${r.id}" does not follow the §8.4 grammar`);
    p.check(!ids.has(r.id), `row ids must be unique ("${r.id}")`);
    ids.add(r.id);
  }
}

/** Validate one payload against WhatsApp's limits. Returns the problems (empty = valid). */
export function payloadProblems(payload: OutboundPayload): string[] {
  const p = new Problems();
  switch (payload.kind) {
    case 'text':
      p.len('text body', payload.body, COPY_LIMITS.textBody);
      break;
    case 'image':
      p.check(!!(payload.imageKey || payload.mediaId || payload.link), 'image needs imageKey, mediaId or link');
      p.len('caption', payload.caption, COPY_LIMITS.imageCaption);
      break;
    case 'buttons':
      p.len('body', payload.body, COPY_LIMITS.bodyWithButtons);
      p.len('footer', payload.footer, COPY_LIMITS.footer);
      header(p, payload.header);
      buttons(p, payload.buttons);
      break;
    case 'list':
      p.len('body', payload.body, COPY_LIMITS.bodyWithList);
      p.len('footer', payload.footer, COPY_LIMITS.footer);
      p.len('list header', payload.header, COPY_LIMITS.headerText); // F10: text only
      p.len('list button', payload.buttonText, COPY_LIMITS.listButton);
      rows(p, payload.sections);
      break;
    case 'cta_url':
      p.len('body', payload.body, COPY_LIMITS.bodyWithButtons);
      p.len('footer', payload.footer, COPY_LIMITS.footer);
      p.len('CTA label', payload.buttonText, COPY_LIMITS.ctaLabel);
      p.check(/^https:\/\//.test(payload.url) || /^http:\/\/localhost[:/]/.test(payload.url), 'CTA url must be https');
      header(p, payload.header);
      break;
    case 'flow':
      p.len('body', payload.body, COPY_LIMITS.bodyWithButtons);
      p.len('footer', payload.footer, COPY_LIMITS.footer);
      p.len('flow header', payload.header, COPY_LIMITS.headerText);
      p.len('flow CTA', payload.cta, COPY_LIMITS.flowCta);
      p.check(isFlowToken(payload.flowToken), `flow token "${payload.flowToken}" does not follow the §8.4 grammar (chk:/pin:)`);
      p.check(payload.flowId.length > 0, 'flowId is empty');
      break;
    case 'template':
      p.check(TEMPLATE_NAME_RE.test(payload.name), `template name "${payload.name}" is invalid`);
      p.check(payload.language.length > 0, 'template language is empty');
      break;
  }
  return p.list;
}

/** Validate a whole request. Throws OutboundValidationError listing every problem. */
export function validateRequest(req: OutboundRequest): void {
  const problems: string[] = [];
  const { waId, bsuid } = req.to;
  if (!waId && !bsuid) problems.push('recipient needs a wa_id or a BSUID');
  if (waId && !WA_ID_RE.test(waId)) problems.push('recipient wa_id must be E.164 without plus (normalise in modules/identity)');
  if (bsuid !== undefined && bsuid !== null && (bsuid.length === 0 || bsuid.length > 128)) problems.push('BSUID must be 1-128 chars (F28)');
  if (req.kind !== req.payload.kind) problems.push(`kind "${req.kind}" does not match payload kind "${req.payload.kind}"`);
  if (!req.intent || req.intent.includes(':')) problems.push('intent is required and must not contain ":"');
  if (!req.idempotencyKey || req.idempotencyKey.length > 200) problems.push('idempotencyKey is required (<= 200 chars, §7.6)');
  problems.push(...payloadProblems(req.payload));
  if (req.templateFallback) {
    problems.push(...payloadProblems({ kind: 'template', ...req.templateFallback }).map((x) => `templateFallback: ${x}`));
  }
  if (problems.length) throw new OutboundValidationError(problems);
}
