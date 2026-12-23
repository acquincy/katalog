/**
 * Which app a visitor came from. Pure. Many apps hide it, WhatsApp above all, so the links
 * Katalog's own share buttons make carry a small mark: /s/amaka-styles?wa. GATE: IDEA-WP-22-20
 */
export const SOURCES = {
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  x: "X",
  telegram: "Telegram",
  qr: "QR code",
  search: "Search",
  website: "Other websites",
  unknown: "Unknown",
} as const;

export type Source = keyof typeof SOURCES;

export const isSource = (value: unknown): value is Source => typeof value === "string" && Object.hasOwn(SOURCES, value);

const MARKS = { wa: "whatsapp", ig: "instagram", tt: "tiktok", fb: "facebook", x: "x", tg: "telegram", qr: "qr" } as const satisfies Record<string, Source>;

export type Mark = keyof typeof MARKS;

export const markLink = (url: string, mark: Mark) => `${url}?${mark}`;

/** The mark is only `?wa`, never `?x=1`, so another site's own parameter is not mistaken for one. */
const markIn = (search: URLSearchParams) => (Object.keys(MARKS) as Mark[]).find((m) => search.get(m) === "");

/** The mark as a page is given it, to keep when an old username forwards to the new one: "?wa", or "". */
export function keepMark(search: Record<string, string | string[] | undefined>): string {
  const mark = (Object.keys(MARKS) as Mark[]).find((m) => search[m] === "");
  return mark ? `?${mark}` : "";
}

/** The same address without the mark, so passing it on from the address bar does not carry it; null = it had none. */
export function withoutMark(href: string): string | null {
  const url = new URL(href);
  const mark = markIn(url.searchParams);
  if (!mark) return null;
  url.searchParams.delete(mark);
  return url.pathname + url.search + url.hash;
}

// The browsers inside the apps name themselves. Instagram's also carries Facebook's words, so it goes first.
const IN_APP: [RegExp, Source][] = [
  [/Instagram/i, "instagram"],
  [/musical_ly|Bytedance|TikTok|trill_/i, "tiktok"],
  [/FBAN|FBAV|FB_IAB/, "facebook"],
  [/Twitter/i, "x"],
  [/Telegram/i, "telegram"],
  [/WhatsApp/i, "whatsapp"],
];

const SITES: [RegExp, Source][] = [
  [/(^|\.)whatsapp(\.com)?$|^wa\.me$|^com\.whatsapp/, "whatsapp"],
  [/(^|\.)instagram\.com$|^com\.instagram\./, "instagram"],
  [/(^|\.)tiktok\.com$|^com\.zhiliaoapp\./, "tiktok"],
  [/(^|\.)(facebook|messenger)\.com$|^com\.facebook\./, "facebook"],
  [/^t\.co$|(^|\.)(x|twitter)\.com$|^com\.twitter\./, "x"],
  [/^t\.me$|(^|\.)telegram\.org$|^org\.telegram\./, "telegram"],
  [/^(www\.)?google\.[a-z.]+$|^com\.google\.android\.googlequicksearchbox$|(^|\.)(bing|duckduckgo)\.com$|(^|\.)search\.yahoo\.com$/, "search"],
];

/** The app it was opened from wins over the mark: a WhatsApp link pasted into an Instagram bio is an Instagram visit. */
export function sourceOf({ href, referrer, userAgent }: { href: string; referrer: string; userAgent: string }): Source {
  const app = IN_APP.find(([words]) => words.test(userAgent));
  if (app) return app[1];
  const here = new URL(href);
  const from = URL.canParse(referrer) ? new URL(referrer).hostname : "";
  const site = SITES.find(([host]) => host.test(from));
  if (site) return site[1];
  const mark = markIn(here.searchParams);
  if (mark) return MARKS[mark];
  return from && from !== here.hostname ? "website" : "unknown";
}
