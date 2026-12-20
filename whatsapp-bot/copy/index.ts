/**
 * /copy - every user-facing string lives here (KATALOG.md §13.6 rule 12), with length tests:
 * button titles <= 20, list row titles <= 24, row descriptions <= 72, body <= 1024 (buttons) / 4096 (lists),
 * footer <= 60. Languages are files (en-NG.ts now; pcm.ts, yo/ig/ha at Stage 2), not code branches.
 * Owner: WP-03 (first strings + length tests), G2 product-conversation-designer for wording.
 *
 * GATE: IDEA-WP-03-4 - §8.10 (line 2925) says strings live in `modules/conversation/i18n/{en,pcm}.json`
 * (ICU MessageFormat); §13.3 / §13.6 rule 12 say `/copy/en-NG.ts`. We follow §13.3 (the task and WP-01 layout).
 */
import { enNG, type CopyKey, type CopySlot, type CopyVars } from './en-NG.js';

export { enNG, fit, type CopyKey, type CopySlot, type CopyVars, type CopyEntry } from './en-NG.js';

/**
 * WhatsApp limits the copy (and the sender's validation in modules/notify) must fit by construction
 * (§5.1 F9-F11, F33; §8.3 rule 6; §8.4). Lengths are counted in UTF-16 code units, which is the
 * stricter count for emoji. Flow CTA limit: D-31 C1 (§5.1 F15, ⚠️ Verify until a dated Meta source is recorded).
 */
export const COPY_LIMITS = {
  buttonTitle: 20,
  listRowTitle: 24,
  listRowDescription: 72,
  bodyWithButtons: 1024,
  bodyWithList: 4096,
  footer: 60,
  /** List header (text only, F10) and text headers on button messages. */
  headerText: 60,
  /** List "button" text (F10). */
  listButton: 20,
  /** CTA URL button label (F11). */
  ctaLabel: 20,
  /** Flow message CTA (`flow_cta`) up to 20 characters (D-31 C1, §5.1 F15 ⚠️ Verify). */
  flowCta: 20,
  /** Plain text message body (Graph limit). */
  textBody: 4096,
  /** Image caption (Graph limit). */
  imageCaption: 1024,
  /** Template quick-reply button text (Meta template limit). */
  templateButton: 25,
  /** §8.4 / F33: interactive ids <= 64 ASCII chars by design. */
  interactiveId: 64,
  maxButtons: 3,
  maxListRows: 10,
  maxListSections: 10,
} as const;

/** The limit each copy slot must respect. */
export const SLOT_LIMITS: Readonly<Record<CopySlot, number>> = {
  text: COPY_LIMITS.textBody,
  buttonsBody: COPY_LIMITS.bodyWithButtons,
  listBody: COPY_LIMITS.bodyWithList,
  ctaBody: COPY_LIMITS.bodyWithButtons,
  flowBody: COPY_LIMITS.bodyWithButtons,
  caption: COPY_LIMITS.imageCaption,
  button: COPY_LIMITS.buttonTitle,
  rowTitle: COPY_LIMITS.listRowTitle,
  rowDesc: COPY_LIMITS.listRowDescription,
  listButton: COPY_LIMITS.listButton,
  header: COPY_LIMITS.headerText,
  footer: COPY_LIMITS.footer,
  ctaLabel: COPY_LIMITS.ctaLabel,
  flowCta: COPY_LIMITS.flowCta,
  prefill: 100, // F27: "We stay under 100 chars anyway"
};

/** Length as WhatsApp limits are checked here: UTF-16 code units (an emoji like 🚚 counts 2). */
export const copyLength = (s: string): number => s.length;

export type Language = 'en';
export const LANGUAGES: Record<Language, typeof enNG> = { en: enNG };

export interface Copy {
  readonly language: Language;
  /** Render a string. Keys with no variables take no second argument. */
  t<K extends CopyKey>(key: K, ...vars: keyof CopyVars<K> extends never ? [] : [CopyVars<K>]): string;
}

/** Copy for a conversation language. Pidgin (`pcm`) is Stage 1 work for G2; until then everything is `en`. */
export function getCopy(language: string = 'en'): Copy {
  const lang: Language = language in LANGUAGES ? (language as Language) : 'en';
  const bundle = LANGUAGES[lang];
  return {
    language: lang,
    t(key, ...vars) {
      const e = bundle[key] as { render: (v: unknown) => string };
      return e.render(vars[0] ?? {});
    },
  };
}

/** Shorthand for English copy. */
export const t: Copy['t'] = (key, ...vars) => getCopy('en').t(key, ...vars);
