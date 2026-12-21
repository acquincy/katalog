import { promises as fs } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { initials } from "@/lib/catalog";
import { LOGO } from "@/lib/logo";
import { UPLOADS_DIR } from "@/lib/server/store";

/**
 * Home-screen icons, drawn on request as PNGs (IDEA-WP-22-4): Katalog's own
 * three-moon K mark for the seller app, and for a shop its profile photo, or its
 * initials on violet when it has none. Icons are full-bleed squares: phones
 * round the corners themselves. `maskable` keeps the mark inside the safe zone.
 */

// Sticker look: one flat violet, no gradient (IDEA-WP-22-5)
const VIOLET = "#5b34d9";

export function clampSize(raw: string | null): number {
  const n = Number.parseInt(raw ?? "", 10);
  return [48, 96, 144, 180, 192, 256, 384, 512].includes(n) ? n : 192;
}

export function katalogIcon(size: number, maskable: boolean): ImageResponse {
  const bag = Math.round(size * (maskable ? 0.5 : 0.68));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: VIOLET }}>
        <svg width={bag} height={bag} viewBox="0 0 32 32">
          <g fill="white" transform={LOGO.transform}>
            {LOGO.strokes.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
        </svg>
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}

const PHOTO_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

/** An uploaded JPEG or PNG as a data URL, for drawing into a PNG. */
export async function uploadDataUrl(logo: string | null | undefined): Promise<string | null> {
  if (!logo || !/^[\w-]+\.(jpe?g|png)$/i.test(logo)) return null;
  const type = PHOTO_TYPES[logo.split(".").pop()!.toLowerCase()];
  try {
    const bytes = await fs.readFile(path.join(/*turbopackIgnore: true*/ UPLOADS_DIR, logo));
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function shopIcon(
  shop: { name: string; logo?: string | null },
  size: number,
): Promise<ImageResponse> {
  const photo = await uploadDataUrl(shop.logo);
  return new ImageResponse(
    photo ? (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo} width={size} height={size} style={{ objectFit: "cover" }} alt="" />
      </div>
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: VIOLET,
          color: "white",
          fontSize: Math.round(size * 0.4),
          fontWeight: 800,
          letterSpacing: "-0.04em",
        }}
      >
        {initials(shop.name)}
      </div>
    ),
    { width: size, height: size, headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
