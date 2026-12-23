import { promises as fs } from "node:fs";
import path from "node:path";
import { AwsClient } from "aws4fetch";
import { DATA_DIR } from "./files";

/**
 * Where uploaded photos are kept: a private bucket (Supabase Storage, over S3) when its keys are set,
 * otherwise a folder on this machine. Customers never reach the bucket itself: /media/<name>
 * reads from here, so a photo that was taken down stays down. GATE: IDEA-WP-22-19
 */
export const PHOTO_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export type PhotoExt = keyof typeof PHOTO_TYPES;

const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** The kind of photo a stored name says it is; null when it is not a name we made. */
export function photoExt(name: string): PhotoExt | null {
  return (NAME.exec(name)?.[1] as PhotoExt | undefined) ?? null;
}

/** What the file really is, from its first bytes. The type a browser sends can be anything. */
export function sniffPhoto(bytes: Uint8Array): PhotoExt | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** More than any phone's camera takes after the browser has shrunk it, and still safe to draw. */
export const MAX_PIXELS = 25_000_000;

/**
 * Width times height, read from the file's own header; null when it is not there. A tiny file
 * can claim to be a gigantic picture, and drawing it into a share card would use all the memory.
 */
export function photoPixels(b: Uint8Array): number | null {
  const kind = sniffPhoto(b);
  const at = (i: number) => b[i] ?? 0;
  const size = (w: number, h: number) => (w > 0 && h > 0 ? w * h : null);
  if (kind === "png") {
    const long = (i: number) => at(i) * 2 ** 24 + (at(i + 1) << 16) + (at(i + 2) << 8) + at(i + 3);
    return size(long(16), long(20));
  }
  if (kind === "webp") {
    const chunk = String.fromCharCode(...b.subarray(12, 16));
    if (chunk === "VP8X") return size(1 + at(24) + (at(25) << 8) + (at(26) << 16), 1 + at(27) + (at(28) << 8) + (at(29) << 16));
    if (chunk === "VP8L") return size(1 + (at(21) | ((at(22) & 0x3f) << 8)), 1 + ((at(22) >> 6) | (at(23) << 2) | ((at(24) & 0x0f) << 10)));
    if (chunk === "VP8 ") return size((at(26) | (at(27) << 8)) & 0x3fff, (at(28) | (at(29) << 8)) & 0x3fff);
    return null;
  }
  if (kind !== "jpg") return null;
  for (let i = 2; i + 8 < b.length; ) {
    if (at(i) !== 0xff) return null;
    const marker = at(i + 1);
    if (marker === 0xff) i += 1; // padding
    // the frame header; C4, C8 and CC sit in the same range and are something else
    else if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return size((at(i + 7) << 8) | at(i + 8), (at(i + 5) << 8) | at(i + 6));
    } else {
      const length = (at(i + 2) << 8) | at(i + 3);
      if (length < 2) return null;
      i += 2 + length;
    }
  }
  return null;
}

type Bucket = { client: AwsClient; url: (name: string) => string };

function bucket(): Bucket | null {
  const { PHOTOS_S3_ENDPOINT, PHOTOS_S3_REGION, PHOTOS_S3_ACCESS_KEY_ID, PHOTOS_S3_SECRET_ACCESS_KEY, PHOTOS_S3_BUCKET } = process.env;
  if (!PHOTOS_S3_ENDPOINT || !PHOTOS_S3_REGION || !PHOTOS_S3_ACCESS_KEY_ID || !PHOTOS_S3_SECRET_ACCESS_KEY || !PHOTOS_S3_BUCKET) {
    if (process.env.VERCEL) throw new Error("The PHOTOS_S3_* settings are missing: photos have nowhere to go (docs/GO-LIVE.md).");
    return null;
  }
  const base = `${PHOTOS_S3_ENDPOINT.replace(/\/+$/, "")}/${PHOTOS_S3_BUCKET}`;
  return {
    client: new AwsClient({
      accessKeyId: PHOTOS_S3_ACCESS_KEY_ID,
      secretAccessKey: PHOTOS_S3_SECRET_ACCESS_KEY,
      service: "s3",
      region: PHOTOS_S3_REGION,
      retries: 2,
    }),
    url: (name) => `${base}/photos/${name}`,
  };
}

const localFile = (name: string) => path.join(/*turbopackIgnore: true*/ DATA_DIR, "uploads", name);

export async function putPhoto(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<void> {
  const ext = photoExt(name);
  if (!ext) throw new Error("not a photo name");
  const store = bucket();
  if (!store) {
    await fs.mkdir(path.dirname(localFile(name)), { recursive: true });
    return fs.writeFile(localFile(name), bytes);
  }
  const response = await store.client.fetch(store.url(name), {
    method: "PUT",
    body: bytes,
    headers: { "Content-Type": PHOTO_TYPES[ext], "Content-Length": String(bytes.byteLength) },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`the photo bucket refused a photo: ${response.status}`);
}

/** null when there is no such photo. */
export async function getPhoto(name: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!photoExt(name)) return null;
  const store = bucket();
  if (!store) {
    try {
      return new Uint8Array(await fs.readFile(localFile(name)));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  }
  const response = await store.client.fetch(store.url(name), { signal: AbortSignal.timeout(15_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`the photo bucket would not give a photo: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

/** The label Vercel's copies of a photo carry, so they can be cleared. */
export const photoTag = (name: string) => `photo-${name.split(".")[0]}`;

/** Clears the copies Vercel keeps near customers. Without it they last up to an hour. */
export async function forgetPhotoCopies(names: string[]): Promise<void> {
  if (!process.env.VERCEL || names.length === 0) return;
  try {
    const { dangerouslyDeleteByTag } = await import("@vercel/functions");
    const tags = names.map(photoTag);
    for (let i = 0; i < tags.length; i += 16) await dangerouslyDeleteByTag(tags.slice(i, i + 16));
  } catch (err) {
    console.error("photo copies were not cleared; they expire within the hour", (err as Error).message);
  }
}
