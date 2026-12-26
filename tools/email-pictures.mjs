/**
 * Draws the shop fronts at the top of Katalog's emails into public/email/, twice their size:
 *   node tools/email-pictures.mjs
 * Mail apps show neither our fonts nor our shapes, so the roof and the sign are pictures. Run
 * it again after changing a sign's words in lib/server/email/signs.ts, and raise SIGNS_VERSION
 * there: mail apps remember a picture by its address. Emails already sent still point at these
 * files, so never delete or rename one. GATE: IDEA-WP-22-23
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og.js";
import sharp from "sharp";
import { LOGO } from "../lib/logo.ts";
import { AT_REST, ROOF, roofShapes } from "../lib/roof.ts";
import { ARCH, archPath } from "../lib/sign.ts";
import { FRONT, SIGNS } from "../lib/server/email/signs.ts";

const INK = "#0b0b10";
const LAVENDER = "#cdbfff";
const SCALE = 2;
const OUT = path.join(import.meta.dirname, "..", "public", "email");
// the K's burst, as in components/sticker.tsx
const BURST =
  "118,60 104.4,71.9 110.2,89 92.5,92.5 89,110.2 71.9,104.4 60,118 48.1,104.4 31,110.2 27.5,92.5 9.8,89 15.6,71.9 2,60 15.6,48.1 9.8,31 27.5,27.5 31,9.8 48.1,15.6 60,2 71.9,15.6 89,9.8 92.5,27.5 110.2,31 104.4,48.1";

const { width, height, side } = FRONT;
const R = 36; // the arch
const ARCH_TOP = 76;
const MIDDLE = ARCH_TOP + R;
const BOARD = MIDDLE + R * (ARCH.rise - 1);
const LEDGE = 7; // the board's thickness, seen from below
const BOTTOM = height - LEDGE;

function front() {
  const line = R * ARCH.inset;
  const gap = R * ARCH.reach;
  const roof = roofShapes(AT_REST)
    .map(({ d, fill, line: drawn }) => `<path d="${d}" fill="${fill ?? "none"}" ${drawn ? `stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"` : ""}/>`)
    .join("");
  const mid = width / 2;
  const k = R * 0.86;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${height * SCALE}" viewBox="0 0 ${width} ${height}">
    <rect x="${side}" y="30" width="${width - side * 2}" height="${height - 30}" fill="${INK}"/>
    <rect x="${side + 2}" y="30" width="${width - side * 2 - 4}" height="${BOARD - 30}" fill="#d9cfff"/>
    <rect x="${side + 2}" y="30" width="${width - side * 2 - 4}" height="46" fill="#a994f2"/>
    <g transform="translate(${mid} ${MIDDLE}) scale(${R / 100})">
      <path d="${archPath(false)}" fill="${INK}"/>
      <path d="${archPath(true)}" fill="none" stroke="${LAVENDER}" stroke-width="${200 / R}"/>
    </g>
    <path d="M${side + 2} ${BOARD + line}H${mid - gap}M${mid + gap} ${BOARD + line}H${width - side - 2}M${side + 2} ${BOTTOM - line}H${width - side - 2}" stroke="${LAVENDER}" stroke-width="2"/>
    <g transform="translate(${mid - k} ${MIDDLE - k + 2}) scale(${k / 60})">
      <polygon points="${BURST}" fill="${LAVENDER}"/>
      <g fill="${INK}" transform="translate(60 60) scale(2.45) translate(-16.6 -16)">${LOGO.strokes.map((d) => `<path d="${d}"/>`).join("")}</g>
    </g>
    <rect x="${side + 2}" y="${BOTTOM}" width="${width - side * 2 - 4}" height="${LEDGE - 2}" fill="#3f22a8"/>
    <g transform="scale(${width / ROOF.width})">${roof}
      <rect x="7" y="0.75" width="346" height="6.5" rx="2" fill="#5b34d9" stroke="${INK}" stroke-width="1.5"/>
      <rect x="12" y="2.2" width="336" height="1.5" fill="#a78ffb"/>
    </g>
  </svg>`;
}

/** Unbounded, as the site uses it. Asked for plainly, Google answers with a font file this can read. */
async function font() {
  const css = await (await fetch("https://fonts.googleapis.com/css2?family=Unbounded:wght@800")).text();
  const url = css.match(/url\((https:[^)]+\.ttf)\)/)?.[1];
  if (!url) throw new Error("Google Fonts gave no .ttf for Unbounded");
  return (await fetch(url)).arrayBuffer();
}

/** The words alone, cut close, so they can be sized and centred by what is really drawn. */
async function lettering(words, data) {
  const image = new ImageResponse(
    { type: "div", props: { style: { display: "flex", padding: 40, fontFamily: "Unbounded", fontSize: 120, letterSpacing: "-0.02em", color: "white", whiteSpace: "nowrap" }, children: words } },
    { width: 2400, height: 260, fonts: [{ name: "Unbounded", data, weight: 800, style: "normal" }] },
  );
  return sharp(Buffer.from(await image.arrayBuffer())).trim().png().toBuffer({ resolveWithObject: true });
}

const data = await font();
const shop = await sharp(Buffer.from(front())).png().toBuffer();
for (const [name, words] of Object.entries(SIGNS)) {
  const cut = await lettering(words, data);
  // 120 is the size it was drawn at; 38 is the size it is wanted at, or less if that is too wide
  const shrink = Math.min((38 * SCALE) / 120, ((width - side * 2 - 56) * SCALE) / cut.info.width);
  const word = await sharp(cut.data).resize({ width: Math.round(cut.info.width * shrink) }).toBuffer({ resolveWithObject: true });
  // between the K and the painted line below, a touch low, clear of the arch
  const centre = (MIDDLE + R * 0.86 + BOTTOM - R * ARCH.inset) / 2 + 1;
  const png = await sharp(shop)
    .composite([{ input: word.data, left: Math.round((width * SCALE - word.info.width) / 2), top: Math.round(centre * SCALE - word.info.height / 2) }])
    .png({ palette: true, quality: 90, effort: 10 })
    .toBuffer();
  await writeFile(path.join(OUT, `${name}.png`), png);
  console.log(`${name}.png  ${words}  ${Math.round(png.length / 1024)} KB`);
}

// The stall from the landing page, for the welcome. PNG, because not every mail app shows webp.
const stall = await sharp(path.join(OUT, "..", "landing", "stall.webp")).trim().resize({ width: 640 }).png({ palette: true, quality: 85, effort: 10 }).toBuffer();
await writeFile(path.join(OUT, "stall.png"), stall);
console.log(`stall.png  ${Math.round(stall.length / 1024)} KB`);
