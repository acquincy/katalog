import { LOGO } from "@/lib/logo";
import { AT_REST, ROOF, roofShapes } from "@/lib/roof";
import { ARCH, signPath } from "@/lib/sign";
import { initials, mediaPath, type ShareTarget } from "@/lib/catalog";

/*
 * What goes on TikTok. A link cannot post there by itself: TikTok takes pictures
 * and videos, so Katalog draws one, full screen (1080 x 1920), from the product's
 * own photos: the shop's roof with the signboard hanging under it, the photo, then the
 * price and the name in plain big letters.
 * The same drawing is a still picture (for phones, which hand it to the TikTok app)
 * and six seconds of video (for computers, where TikTok's upload page takes it).
 * Everything that matters stays clear of TikTok's own buttons and caption.
 * GATE: IDEA-WP-22-8, IDEA-WP-22-12
 */

export const POST = { width: 1080, height: 1920, seconds: 6 } as const;
/** by this time everything has landed; the still picture is taken here */
export const SETTLED = 1.45;

const INK = "#0b0b10";
const LAVENDER = "#cdbfff";
/** where things stand; TikTok keeps the right edge and the bottom for itself */
const SIGN = { x: 420, w: 744, h: 316, r: 72, top: 270 };
const PHOTO = { x: 48, y: 622, w: 744, h: 690, round: 40 };

type Pen = CanvasRenderingContext2D;
export type PostParts = {
  shop: string;
  title: string;
  price: string | null;
  photos: HTMLImageElement[];
  display: string;
  text: string;
};

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** 0 until `from`, then up to 1 with a small overshoot, like a sticker slapped on */
function pop(t: number, from: number, length = 0.45): number {
  const v = clamp((t - from) / length);
  if (v === 0 || v === 1) return v;
  return 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;
}

function load(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

/** Fetches the photos and fonts the drawing needs. */
export async function gatherPost(target: ShareTarget): Promise<PostParts> {
  const style = getComputedStyle(document.body);
  const display = style.getPropertyValue("--font-display").trim() || "sans-serif";
  const text = style.getPropertyValue("--font-text").trim() || "sans-serif";
  const [photos] = await Promise.all([
    Promise.all(target.photos.map((name) => load(mediaPath(name)))),
    document.fonts.load(`800 80px ${display}`, `${target.shop}₦`).catch(() => []),
    document.fonts.load(`700 56px ${text}`, `${target.title}₦`).catch(() => []),
  ]);
  return {
    shop: target.shop,
    title: target.price ? target.title : "See everything in my shop",
    price: target.price,
    photos: photos.filter((p) => p !== null),
    display,
    text,
  };
}

/** Sets the largest size, up to `most`, at which the words fit; very long ones are cut short. */
function fit(pen: Pen, words: string, weight: number, family: string, most: number, least: number, width: number): string {
  for (let size = most; size >= least; size -= 2) {
    pen.font = `${weight} ${size}px ${family}`;
    if (pen.measureText(words).width <= width) return words;
  }
  let cut = words;
  while (cut.length > 1 && pen.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** The same roof as on every shop, hanging down to `drop` of its height. */
function roof(pen: Pen, drop: number) {
  if (drop <= 0) return;
  const grow = new DOMMatrix([(POST.width + 40) / ROOF.width, 0, 0, (264 / ROOF.height) * drop, -20, 0]);
  pen.strokeStyle = INK;
  pen.lineWidth = 3.5;
  pen.lineJoin = "round";
  for (const { d, fill, line } of roofShapes(AT_REST)) {
    const shape = new Path2D();
    shape.addPath(new Path2D(d), grow);
    if (fill) {
      pen.fillStyle = fill;
      pen.fill(shape);
    }
    if (line) pen.stroke(shape);
  }
  pen.fillStyle = "#5b34d9";
  pen.fillRect(-10, 0, POST.width + 20, 32 * drop);
  pen.fillStyle = INK;
  pen.fillRect(-10, 32 * drop, POST.width + 20, 3.5);
}

/** The K's burst, `r` round. */
function burst(pen: Pen, x: number, y: number, r: number) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.14);
  pen.beginPath();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const reach = i % 2 ? r * 0.79 : r;
    pen.lineTo(Math.cos(a) * reach, Math.sin(a) * reach);
  }
  pen.closePath();
  pen.fillStyle = LAVENDER;
  pen.fill();
  pen.scale(r / 24.5, r / 24.5);
  pen.translate(-16.6, -16);
  pen.fillStyle = INK;
  for (const d of LOGO.strokes) pen.fill(new Path2D(d));
  pen.restore();
}

/** A long name in two lines, split where they come out most even; a short one as it is. */
function twoLines(name: string): [string, string?] {
  const words = name.trim().split(/\s+/);
  if (name.length <= 17 || words.length < 2) return [name];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")] as [string, string]);
  return splits.reduce((best, s) => (Math.max(...s.map((l) => l.length)) < Math.max(...best.map((l) => l!.length)) ? s : best));
}

/** The shop's signboard on its two rods, swinging a little from where they start. */
function sign(pen: Pen, parts: PostParts, drop: number, t: number) {
  const { x, w, h, r, top } = SIGN;
  pen.save();
  pen.translate(x, (drop - 1) * 620);
  pen.rotate(Math.sin(t * 0.9) * 0.007);
  for (const side of [-1, 1]) {
    pen.fillStyle = INK;
    pen.fillRect(side * 230 - 11, 0, 22, top + r * ARCH.rise + 10);
    pen.fillStyle = "#5b34d9";
    pen.fillRect(side * 230 - 8, 0, 16, top + r * ARCH.rise + 10);
  }
  pen.translate(-w / 2, top);
  pen.fillStyle = INK;
  pen.fill(new Path2D(signPath(w, h, r)));
  pen.strokeStyle = LAVENDER;
  pen.lineWidth = 4;
  pen.stroke(new Path2D(signPath(w, h, r, r * ARCH.inset)));
  burst(pen, w / 2, r * 1.02, r * 0.59);
  pen.fillStyle = "#ffffff";
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  const middle = (r * 1.62 + h) / 2 + 2;
  const [first, second] = twoLines(parts.shop);
  if (second) {
    // both lines at the size the longer one needs
    const longer = first.length > second.length ? first : second;
    [first, second].forEach((line, i) => {
      fit(pen, longer, 800, parts.display, 62, 34, w - 90);
      pen.fillText(line, w / 2, middle + (i ? 34 : -34));
    });
  } else pen.fillText(fit(pen, first, 800, parts.display, 72, 34, w - 90), w / 2, middle);
  pen.restore();
}

/** Fills the box with the photo, cropped to it, slowly moving closer. */
function cover(pen: Pen, image: HTMLImageElement, x: number, y: number, w: number, h: number, near: number) {
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight) * near;
  const iw = image.naturalWidth * scale;
  const ih = image.naturalHeight * scale;
  pen.drawImage(image, x + (w - iw) / 2, y + (h - ih) * 0.3, iw, ih);
}

/** Draws the post as it stands `t` seconds in. */
export function drawPost(pen: Pen, parts: PostParts, t: number) {
  const { width, height } = POST;
  pen.setTransform(pen.canvas.width / width, 0, 0, pen.canvas.height / height, 0, 0);

  const wall = pen.createLinearGradient(0, 0, 0, height);
  wall.addColorStop(0, "#b9a7fb");
  wall.addColorStop(0.35, LAVENDER);
  wall.addColorStop(1, "#e8e0ff");
  pen.fillStyle = wall;
  pen.fillRect(0, 0, width, height);

  // the sign comes down from behind the roof
  sign(pen, parts, pop(t, 0.2, 0.6), t);
  roof(pen, 0.25 + 0.75 * pop(t, 0, 0.5));

  const { x, y, w, h, round } = PHOTO;
  const landed = pop(t, 0.45, 0.5);
  if (landed > 0) {
    pen.save();
    pen.translate(x + w / 2, y + h / 2);
    pen.scale(0.6 + 0.4 * landed, 0.6 + 0.4 * landed);
    pen.translate(-w / 2, -h / 2);
    pen.beginPath();
    pen.roundRect(0, 0, w, h, round);
    pen.clip();
    pen.fillStyle = "#e2dbff";
    pen.fillRect(0, 0, w, h);
    if (parts.photos.length > 0) {
      // each photo gets its turn, the next one sliding over the last
      const each = Math.max(1.4, (POST.seconds - 1) / parts.photos.length);
      const at = Math.max(0, t - SETTLED) / each;
      const now = Math.floor(at) % parts.photos.length;
      const into = at - Math.floor(at);
      cover(pen, parts.photos[now], 0, 0, w, h, 1 + 0.05 * into);
      if (parts.photos.length > 1 && into > 0.86) {
        const s = (into - 0.86) / 0.14;
        pen.translate(w * (1 - s * s * (3 - 2 * s)), 0);
        cover(pen, parts.photos[(now + 1) % parts.photos.length], 0, 0, w, h, 1);
      }
    } else {
      pen.fillStyle = "#5b34d9";
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.font = `800 230px ${parts.display}`;
      pen.fillText(initials(parts.shop), w / 2, h / 2);
    }
    pen.restore();
  }

  // the words under it, one after another
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  let line = y + h;
  const say = (words: string, weight: number, family: string, size: number, step: number, colour: string, from: number) => {
    line += step;
    const come = clamp((t - from) / 0.35);
    if (come <= 0) return;
    pen.save();
    pen.globalAlpha = come;
    pen.fillStyle = colour;
    const shown = fit(pen, words, weight, family, size, size * 0.6, w);
    pen.fillText(shown, x, line + (1 - come) ** 2 * 40);
    pen.restore();
  };
  if (parts.price) say(parts.price, 800, parts.display, 92, 106, INK, 0.75);
  say(parts.title, 600, parts.text, 50, parts.price ? 66 : 84, INK, 0.9);
  say("Link in my bio", 700, parts.text, 42, 60, "#3f22a8", 1.05);
}

const fileName = (parts: PostParts) => `${(parts.price ? parts.title : parts.shop).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "katalog"}-tiktok`;

export async function postPicture(parts: PostParts): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = POST.width;
  canvas.height = POST.height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("no canvas");
  drawPost(pen, parts, SETTLED);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("no picture");
  return new File([blob], `${fileName(parts)}.jpg`, { type: "image/jpeg" });
}

/** The first kind of video this browser can record that TikTok also takes; null if none. */
export function videoType(): string | null {
  if (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype)) return null;
  const kinds = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9", "video/webm"];
  return kinds.find((kind) => MediaRecorder.isTypeSupported(kind)) ?? null;
}

/** Records the drawing as it plays on `canvas`. It takes as long as the video is. */
export function postVideo(canvas: HTMLCanvasElement, parts: PostParts, type: string, signal: AbortSignal): Promise<File> {
  return new Promise((resolve, reject) => {
    const pen = canvas.getContext("2d");
    if (!pen) return reject(new Error("no canvas"));
    canvas.width = POST.width;
    canvas.height = POST.height;
    drawPost(pen, parts, 0);
    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6_000_000 });
    const pieces: Blob[] = [];
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach((track) => track.stop());
    };
    recorder.ondataavailable = (e) => e.data.size > 0 && pieces.push(e.data);
    recorder.onerror = () => reject(new Error("recording failed"));
    recorder.onstop = () => {
      if (signal.aborted) return reject(new DOMException("closed", "AbortError"));
      const plain = type.split(";")[0];
      resolve(new File(pieces, `${fileName(parts)}.${plain === "video/mp4" ? "mp4" : "webm"}`, { type: plain }));
    };
    signal.addEventListener("abort", stop, { once: true });
    recorder.start();
    const from = performance.now();
    const tick = (now: number) => {
      const t = Math.max(0, now - from) / 1000;
      drawPost(pen, parts, Math.min(t, POST.seconds));
      if (t >= POST.seconds) return stop();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  });
}
