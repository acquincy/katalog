/**
 * Real photos for the sample products and the landing page, in public/samples.
 * All are from Unsplash, free for commercial use; who took each one is in
 * assets/product-photos/CREDITS.md. A product refers to one as
 * "sample-<key>.jpg". They are mock-ups: only ever attached to sample
 * products, never to a seller's own.
 */
const KEYS = ["shirt", "handbag", "gold-heels", "heels", "headwrap", "fabric", "perfume", "shorts", "headphones", "watch"] as const;

export type SamplePhoto = (typeof KEYS)[number];

/** The drawings these photos took over from, still named on products saved before 2026-12-22. */
const BEFORE: Record<string, SamplePhoto> = { dress: "shirt", set: "fabric", clutch: "handbag", gele: "headwrap", phone: "headphones" };

/** Which sample photo a stored picture name means; null for a seller's own upload. */
export function samplePhotoKey(name: string): SamplePhoto | null {
  const key = /^sample-([a-z-]+)\.(?:jpg|png)$/.exec(name)?.[1];
  if (!key) return null;
  return KEYS.find((k) => k === key) ?? (Object.hasOwn(BEFORE, key) ? BEFORE[key] : null);
}

export function samplePhotoName(key: SamplePhoto): string {
  return `sample-${key}.jpg`;
}

/** 800 x 1200, or 400 x 600 when `small`. */
export function samplePhotoPath(key: SamplePhoto, small = false): string {
  return small ? `/samples/small/${key}.webp` : `/samples/${key}.jpg`;
}
