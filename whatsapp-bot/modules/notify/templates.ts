/**
 * Template registry - KATALOG.md §8.7 (lines 2866-2894), §13.3 (`templates/` YAML is the source of truth,
 * synced to Meta by CI - WP-16), §6.6 (`TEMPLATE_FOR[intent.kind]`).
 *
 * Loads `templates/*.yaml`, validates each file, and builds Graph `components` for a send so a template
 * with the wrong number of parameters or a quick-reply payload outside the §8.4 grammar never reaches Meta.
 * Approval status lives in `message_templates` (WP-16); until that sync exists every YAML template counts
 * as available in dev/sim.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import { COPY_LIMITS } from '@katalog/copy';
import { isInteractiveId, OutboundValidationError } from './validate.js';

export const TEMPLATE_CATEGORIES = ['UTILITY', 'MARKETING', 'AUTHENTICATION'] as const;
export type TemplateCategoryName = (typeof TEMPLATE_CATEGORIES)[number];

const ButtonSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('QUICK_REPLY'), text: z.string().min(1).max(COPY_LIMITS.templateButton) }),
  z.object({ type: z.literal('OTP'), otp_type: z.enum(['COPY_CODE', 'ONE_TAP', 'ZERO_TAP']), text: z.string().min(1).max(COPY_LIMITS.templateButton) }),
]);

export const TemplateDefSchema = z
  .object({
    name: z.string().regex(/^[a-z0-9_]{1,512}$/),
    category: z.enum(TEMPLATE_CATEGORIES),
    language: z.string().min(2),
    stage: z.union([z.literal(1), z.literal(2)]).default(1),
    intents: z.array(z.string().regex(/^[a-z0-9_]+$/)).default([]),
    header: z.enum(['IMAGE', 'TEXT']).optional(),
    body: z.string().min(1).max(1024),
    example: z.array(z.string()).default([]),
    buttons: z.array(ButtonSchema).max(10).default([]),
  })
  .superRefine((t, ctx) => {
    const n = bodyParamCount(t.body);
    if (n < 0) ctx.addIssue({ code: 'custom', message: 'body variables must be numbered {{1}}..{{n}} without gaps' });
    else if (t.example.length !== n) ctx.addIssue({ code: 'custom', message: `example has ${t.example.length} values, body has ${n} variables` });
  });
export type TemplateDef = z.infer<typeof TemplateDefSchema>;

/** Number of `{{n}}` variables, or -1 if they are not exactly 1..n. */
export function bodyParamCount(body: string): number {
  const nums = [...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => Number(m[1]));
  const uniq = [...new Set(nums)].sort((a, b) => a - b);
  return uniq.every((v, i) => v === i + 1) ? uniq.length : -1;
}

/** Words that make a UTILITY template look like marketing (F8: Meta then approves it as MARKETING). */
export const PROMOTIONAL_WORDS = ['sale', 'discount', 'offer', 'promo', 'deal', 'new arrivals', '% off', 'limited time', 'shop now', 'buy now', 'check out our'];

/** §8.7 rule checks on a parsed definition. Returns problems (empty = ok). */
export function templateRuleProblems(t: TemplateDef): string[] {
  const problems: string[] = [];
  if (t.category === 'UTILITY') {
    const lower = t.body.toLowerCase();
    for (const w of PROMOTIONAL_WORDS) if (lower.includes(w)) problems.push(`UTILITY body contains promotional "${w}" (F8)`);
  }
  if (t.category !== 'AUTHENTICATION') {
    const b = t.body.trim();
    if (/^\{\{\d+\}\}/.test(b)) problems.push('body starts with a variable (§8.7)');
    if (/\{\{\d+\}\}$/.test(b)) problems.push('body ends with a variable (§8.7)');
  }
  return problems;
}

export interface TemplateParams {
  /** Image header (when the template has `header: IMAGE`): a public URL or a Meta media id. */
  headerImage?: { link: string } | { mediaId: string };
  /** One string per body variable, in order. Money is pre-formatted without ₦ ("35,000"), §8.3 rule 3. */
  body: string[];
  /** §8.4 ids, one per quick-reply button, in order (§8.7: "payload is set at send time"). */
  buttonPayloads?: string[];
  /** AUTHENTICATION only: the code for the copy-code button. */
  otpCode?: string;
}

export interface TemplateRef {
  name: string;
  language: string;
  components: unknown[];
}

export class TemplateRegistry {
  readonly #byName = new Map<string, TemplateDef>();
  readonly #byIntent = new Map<string, TemplateDef>();

  constructor(defs: TemplateDef[]) {
    for (const d of defs) {
      if (this.#byName.has(d.name)) throw new Error(`duplicate template "${d.name}"`);
      this.#byName.set(d.name, d);
      for (const i of d.intents) {
        if (this.#byIntent.has(i)) throw new Error(`intent "${i}" is mapped to two templates`);
        this.#byIntent.set(i, d);
      }
    }
  }

  get(name: string): TemplateDef | undefined {
    return this.#byName.get(name);
  }
  /** The window-closed fallback for an intent (§6.6 `TEMPLATE_FOR`), if any. */
  forIntent(intent: string): TemplateDef | undefined {
    return this.#byIntent.get(intent);
  }
  all(): TemplateDef[] {
    return [...this.#byName.values()];
  }

  /**
   * Build a template send (`{ name, language, components }`) with Graph components. Throws
   * OutboundValidationError on a parameter-count mismatch, a bad payload id or an illegal parameter.
   */
  build(name: string, params: TemplateParams): TemplateRef {
    const def = this.#byName.get(name);
    if (!def) throw new OutboundValidationError([`unknown template "${name}" (not in templates/*.yaml)`]);
    const problems: string[] = [];
    const n = bodyParamCount(def.body);
    if (params.body.length !== n) problems.push(`${name}: ${params.body.length} body parameters given, template has ${n}`);
    for (const p of params.body) {
      // Meta rejects template parameters with newlines, tabs or more than 4 consecutive spaces.
      if (!p.trim() || /[\n\t]| {5,}/.test(p)) problems.push(`${name}: parameter "${p.slice(0, 20)}" is empty or has newlines/tabs/5+ spaces`);
    }
    if (def.header === 'IMAGE' && !params.headerImage) problems.push(`${name}: needs an image header`);
    const qr = def.buttons.filter((b) => b.type === 'QUICK_REPLY');
    const payloads = params.buttonPayloads ?? [];
    if (payloads.length !== qr.length) problems.push(`${name}: ${payloads.length} button payloads given, template has ${qr.length} quick replies`);
    for (const p of payloads) if (!isInteractiveId(p)) problems.push(`${name}: payload "${p}" does not follow the §8.4 grammar`);
    if (def.category === 'AUTHENTICATION' && !params.otpCode) problems.push(`${name}: needs otpCode`);
    if (problems.length) throw new OutboundValidationError(problems);

    const components: unknown[] = [];
    if (def.header === 'IMAGE' && params.headerImage) {
      const image = 'link' in params.headerImage ? { link: params.headerImage.link } : { id: params.headerImage.mediaId };
      components.push({ type: 'header', parameters: [{ type: 'image', image }] });
    }
    if (n > 0) components.push({ type: 'body', parameters: params.body.map((text) => ({ type: 'text', text })) });
    let index = 0;
    for (const b of def.buttons) {
      if (b.type === 'QUICK_REPLY') {
        components.push({ type: 'button', sub_type: 'quick_reply', index: String(index), parameters: [{ type: 'payload', payload: payloads[index] }] });
      } else {
        components.push({ type: 'button', sub_type: 'url', index: String(index), parameters: [{ type: 'text', text: params.otpCode }] });
      }
      index++;
    }
    return { name: def.name, language: def.language, components };
  }
}

/** The repository's `templates/` directory. */
export const TEMPLATES_DIR = fileURLToPath(new URL('../../templates/', import.meta.url));

/** Parse + validate every `*.yaml` in `dir`. Throws listing all problems (schema errors, §8.7 is checked in tests). */
export function loadTemplateDefs(dir: string = TEMPLATES_DIR): TemplateDef[] {
  const files = readdirSync(dir).filter((f) => f.endsWith('.yaml')).sort();
  const problems: string[] = [];
  const defs: TemplateDef[] = [];
  for (const f of files) {
    const parsed = TemplateDefSchema.safeParse(parseYaml(readFileSync(join(dir, f), 'utf8')));
    if (!parsed.success) {
      problems.push(`${f}: ${parsed.error.issues.map((i) => `${i.path.join('.') || '(root)'} ${i.message}`).join('; ')}`);
      continue;
    }
    if (`${parsed.data.name}.yaml` !== f) problems.push(`${f}: file name must be <name>.yaml`);
    defs.push(parsed.data);
  }
  if (problems.length) throw new Error(`invalid templates:\n  - ${problems.join('\n  - ')}`);
  return defs;
}

let cached: TemplateRegistry | undefined;
/** The process-wide registry from `templates/` (loaded once). */
export function defaultTemplateRegistry(): TemplateRegistry {
  cached ??= new TemplateRegistry(loadTemplateDefs());
  return cached;
}
