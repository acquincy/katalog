import { ImageResponse } from "next/og";
import { LOGO } from "@/lib/logo";
import { getPhoto } from "@/lib/server/media-storage";

/**
 * Home-screen icons, drawn on request as PNGs (IDEA-WP-22-4): Katalog's own
 * three-moon K mark, for the seller app and every shop alike (IDEA-WP-22-6).
 * Icons are full-bleed squares: phones round the corners themselves.
 * `maskable` keeps the mark inside the safe zone.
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
    const bytes = await getPhoto(logo);
    return bytes && `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}
