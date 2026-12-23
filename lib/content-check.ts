import { formatNaira } from "./money";
import { normalisePhone } from "./phone";
import type { Product, Shop } from "./types";

/**
 * Reads what sellers write and points out what a person should look at. It never hides
 * anything itself: a flag puts the shop or product in the admin's review list. It reads
 * words, numbers and prices only; it cannot see what is in a photo. GATE: IDEA-WP-22-18
 */
export type FlagRule =
  | "weapons"
  | "drugs"
  | "fake"
  | "stolen"
  | "fraud"
  | "adult"
  | "wildlife"
  | "medicine"
  | "rude"
  | "link"
  | "number"
  | "price"
  | "same-name"
  | "same-phone"
  | "katalog-name";

export type Flag = {
  rule: FlagRule;
  /** high = likely breaks the terms; check = worth a look */
  level: "high" | "check";
  label: string;
  /** the words that set it off */
  found: string;
};

type WordRule = { rule: FlagRule; level: Flag["level"]; label: string; words: string[]; fine?: string[] };

/**
 * Whole words only, plurals included. `fine` is taken out of the text first, so a glue
 * gun is not a gun. Follows /terms: "No stolen, fake or illegal goods."
 */
const WORD_RULES: WordRule[] = [
  {
    rule: "weapons",
    level: "high",
    label: "Weapon",
    words: ["gun", "pistol", "rifle", "revolver", "shotgun", "firearm", "ammo", "ammunition", "grenade", "taser"],
    fine: ["glue gun", "massage gun", "water gun", "toy gun", "nail gun", "spray gun", "heat gun", "tattoo gun", "price gun", "gun metal"],
  },
  {
    rule: "drugs",
    level: "high",
    label: "Drugs",
    words: [
      "cocaine", "heroin", "crystal meth", "methamphetamine", "cannabis", "marijuana", "weed", "ghana loud", "canadian loud",
      "tramadol", "tramol", "codeine", "rohypnol", "refnol", "ecstasy pill", "lsd", "magic mushroom",
    ],
    fine: ["weed killer", "weed remover", "sea weed", "tumble weed"],
  },
  {
    rule: "fake",
    level: "high",
    label: "Fake goods",
    words: ["fake", "replica", "counterfeit", "master copy", "first copy", "high copy", "mirror copy", "mirror quality", "clone"],
    fine: [
      "fake lash", "fake lashes", "fake eyelash", "fake eyelashes", "fake nail", "fake nails", "fake flower", "fake flowers",
      "fake plant", "fake plants", "fake fur", "fake leather", "fake hair", "no fake", "not fake",
    ],
  },
  {
    rule: "stolen",
    level: "high",
    label: "Stolen goods",
    words: ["stolen", "icloud locked", "blacklisted imei", "no questions asked"],
  },
  {
    rule: "fraud",
    level: "high",
    label: "Fraud",
    words: ["cloned card", "cvv", "fullz", "bank logs", "fake id", "fake alert", "fake certificate", "fake passport", "hacked account", "double your money"],
  },
  { rule: "adult", level: "high", label: "Adult", words: ["porn", "porno", "nudes", "escort service", "hookup", "sex toy", "dildo", "vibrator"] },
  { rule: "wildlife", level: "high", label: "Wildlife", words: ["elephant ivory", "elephant tusk", "pangolin", "rhino horn"] },
  {
    rule: "medicine",
    level: "check",
    label: "Medicine",
    words: ["antibiotic", "abortion", "misoprostol", "cytotec", "viagra", "insulin", "sleeping pill", "prescription drug"],
  },
  { rule: "rude", level: "check", label: "Rude words", words: ["fuck", "fucking", "shit", "bitch", "asshole", "bastard", "wtf"] },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const wholeWords = (words: string[], plural: boolean) =>
  new RegExp(`(?<![a-z0-9])(?:${words.map((w) => escape(w).replace(/ /g, "[\\s-]*")).join("|")})${plural ? "(?:e?s)?" : ""}(?![a-z0-9])`, "g");

const COMPILED = WORD_RULES.map((r) => ({ ...r, match: wholeWords(r.words, true), skip: r.fine ? wholeWords(r.fine, true) : null }));

function plain(text: string): string {
  return text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** "c0deine" and "g@n" read as words: digits and signs that stand in for letters are put back. */
const LOOKALIKE: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "@": "a", $: "s" };
function unmasked(text: string): string {
  return text.replace(/[a-z0-9@$]+/g, (word) => (/[a-z]/.test(word) ? word.replace(/[01345@$]/g, (c) => LOOKALIKE[c]) : word));
}

function wordFlags(text: string): Flag[] {
  const read = plain(text);
  const versions = [...new Set([read, unmasked(read)])];
  return COMPILED.flatMap(({ rule, level, label, match, skip }) => {
    for (const version of versions) {
      const found = (skip ? version.replace(skip, " . ") : version).match(match);
      if (found) return [{ rule, level, label, found: [...new Set(found)].join(", ") }];
    }
    return [];
  });
}

// The name before the dot has a longest length and can only start where a word starts: without
// both, one long line of letters would keep the admin screens busy for minutes.
const LINK = /(?:https?:\/\/|www\.)\S+|(?<![\w@.-])(?=[0-9-]{0,62}[a-z])[a-z0-9-]{1,63}\.(?:(?:com|ng|net|org|ly)(?![\w-])|(?:me|co|shop|store|link|xyz|info)\/)\S*/gi;
// 10 to 14 digits in a row (a phone or an account number), or a Nigerian mobile with gaps.
// A list of sizes ("37 38 39 40 41 42") is neither.
const NUMBER = /(?<!\d)(?:\d{10,14}|(?:\+?234[\s-]?|0)[789]\d{2}[\s-]\d{3}[\s-]?\d{4})(?!\d)/g;

/** For logs, which never carry a full phone or account number (CLAUDE.md rule 13). */
export function maskNumbers(text: string): string {
  return text.replace(NUMBER, (n) => `•••• ${n.replace(/\D/g, "").slice(-4)}`);
}

function contactFlags(text: string, ownPhone: string): Flag[] {
  const links = text.match(LINK) ?? [];
  const numbers = (text.replace(LINK, " ").match(NUMBER) ?? []).filter((n) => normalisePhone(n) !== ownPhone);
  return [
    ...(links.length ? [{ rule: "link", level: "check", label: "Link", found: links.join(", ") } as const] : []),
    ...(numbers.length ? [{ rule: "number", level: "check", label: "Phone or account number", found: numbers.join(", ") } as const] : []),
  ];
}

/** Below ₦100 or above ₦10,000,000: most likely a typing mistake, or bait. */
export const LOW_PRICE_KOBO = 100_00;
export const HIGH_PRICE_KOBO = 10_000_000_00;

export function checkProduct(product: Product, shop: Pick<Shop, "phone">): Flag[] {
  // " . " keeps the end of one field from joining the start of the next into a phrase
  const text = [product.name, product.description, product.category ?? "", ...product.variants.map((v) => v.name)].join(" . ");
  const prices = [product.price_kobo, ...product.variants.flatMap((v) => (v.price_kobo === null ? [] : [v.price_kobo]))];
  const odd = prices.find((p) => p < LOW_PRICE_KOBO || p > HIGH_PRICE_KOBO);
  return [
    ...wordFlags(text),
    ...contactFlags(text, shop.phone),
    ...(odd === undefined ? [] : [{ rule: "price", level: "check", label: "Odd price", found: formatNaira(odd) } as const]),
  ];
}

const nameKey = (name: string) => plain(name).replace(/[^a-z0-9]/g, "");

export function checkShop(shop: Shop, others: Shop[]): Flag[] {
  const text = [shop.name, shop.slug.replaceAll("-", " "), shop.tagline, shop.location ?? "", ...(shop.sections ?? [])].join(" . ");
  const flags = [...wordFlags(text), ...contactFlags(text, shop.phone)];
  if (nameKey(shop.name + shop.slug).includes("katalog")) {
    flags.push({ rule: "katalog-name", level: "high", label: "Uses the Katalog name", found: shop.name });
  }
  const rest = others.filter((o) => o.id !== shop.id);
  const handles = (shops: Shop[]) => shops.map((s) => `@${s.slug}`).sort().join(", ");
  const sameName = rest.filter((o) => nameKey(o.name) !== "" && nameKey(o.name) === nameKey(shop.name));
  if (sameName.length) flags.push({ rule: "same-name", level: "check", label: "Same name as", found: handles(sameName) });
  const samePhone = rest.filter((o) => o.phone === shop.phone);
  if (samePhone.length) flags.push({ rule: "same-phone", level: "check", label: "Same WhatsApp as", found: handles(samePhone) });
  return flags;
}
