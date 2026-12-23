import { promises as fs } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { LOGO, LOGO_NAME } from "@/lib/logo";
import { samplePhotoKey, samplePhotoPath } from "@/lib/sample-photos";
import { initials } from "@/lib/catalog";
import { uploadDataUrl } from "@/lib/server/app-icon";

/**
 * The picture WhatsApp, Instagram, Facebook and X show under a shared link
 * (IDEA-WP-22-4). Every card is Katalog's: violet, with the three-moon K
 * large in the background, so a Katalog link is known on sight. On top: the
 * shop or product, the shop's @username, and a photo when there is one.
 */

export const CARD = { width: 1200, height: 630 } as const;

const CACHE = { "Cache-Control": "public, max-age=600, stale-while-revalidate=86400" };

/** A product photo or shop logo, as something the renderer can draw. */
export async function cardPhoto(name: string | null | undefined): Promise<string | null> {
  if (!name) return null;
  const key = samplePhotoKey(name);
  if (key) {
    const bytes = await fs.readFile(path.join(process.cwd(), "public", samplePhotoPath(key)));
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  }
  return uploadDataUrl(name);
}

function Mark({ size, tile, opacity = 1 }: { size: number; tile?: "purple" | "black"; opacity?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" style={{ opacity }}>
      {tile && <rect width="32" height="32" rx="7" fill={LOGO[tile]} />}
      <g fill="white" transform={LOGO.transform}>
        {LOGO.strokes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/** The built-in font has no ₦, so the sign is drawn: an N with two bars. */
function Money({ text, size, color }: { text: string; size: number; color: string }) {
  const parts = text.split("₦");
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: size, color }}>
      {parts.map((part, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center" }}>
          {i > 0 && (
            <svg width={size * 0.66} height={size * 0.74} viewBox="0 0 20 22" style={{ marginRight: size * 0.04 }}>
              <path d="M4 21V1.5L16 20.5V1" fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" />
              <path d="M0.5 9H19.5M0.5 13H19.5" stroke={color} strokeWidth="1.9" />
            </svg>
          )}
          {part}
        </div>
      ))}
    </div>
  );
}

/**
 * Katalog's own link preview: the K sign with the name Katalog under it, solid
 * white on violet. Both stay inside the middle square, because some apps crop
 * the card to one. GATE: IDEA-WP-22-21
 */
export function logoCard(): ImageResponse {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: LOGO.purple }}>
        <svg width={CARD.width} height={CARD.height} viewBox="0 0 1200 630">
          <g fill="white" transform="translate(402.2 41.8) scale(12)">
            <g transform={LOGO.transform}>
              {LOGO.strokes.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </g>
          <path fill="white" transform="translate(306.7 528.9) scale(1.187)" d={LOGO_NAME} />
        </svg>
      </div>
    ),
    { ...CARD, headers: CACHE },
  );
}

export function shareCard({
  title,
  line,
  handle,
  photo,
  avatar,
}: {
  title: string;
  /** the price, or the shop's tagline */
  line?: string | null;
  /** "@amaka-styles" */
  handle?: string | null;
  photo?: string | null;
  /** shop logo (data URL) or its initials */
  avatar?: { photo: string | null; name: string } | null;
}): ImageResponse {
  const long = title.length > 26;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          overflow: "hidden",
          // Sticker look: flat violet, ink and lavender; no gradient, no green (IDEA-WP-22-5)
          background: "#5b34d9",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        {/* the brand, big and quiet behind everything */}
        <div style={{ position: "absolute", right: -170, bottom: -230, display: "flex" }}>
          <Mark size={900} opacity={0.13} />
        </div>
        <div style={{ position: "absolute", left: -60, top: -110, display: "flex" }}>
          <Mark size={300} opacity={0.06} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", flex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ display: "flex", borderRadius: 14, boxShadow: "0 0 0 3px #0b0b10" }}>
              <Mark size={56} tile="black" />
            </div>
            <span style={{ fontSize: 34, fontWeight: 700, letterSpacing: "-0.02em" }}>Katalog</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", maxWidth: photo ? 620 : 980 }}>
            {avatar && (
              <div
                style={{
                  display: "flex",
                  width: 92,
                  height: 92,
                  marginBottom: 26,
                  borderRadius: 999,
                  overflow: "hidden",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "#cdbfff",
                  color: "#0b0b10",
                  boxShadow: "0 0 0 4px #0b0b10",
                  fontSize: 38,
                  fontWeight: 700,
                }}
              >
                {avatar.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatar.photo} width={92} height={92} style={{ objectFit: "cover" }} alt="" />
                ) : (
                  initials(avatar.name)
                )}
              </div>
            )}
            <div style={{ fontSize: long ? 58 : 74, fontWeight: 700, lineHeight: 1.05, letterSpacing: "-0.03em" }}>{title}</div>
            {line && (
              <div style={{ display: "flex", marginTop: 18 }}>
                <Money text={line} size={40} color="#ffffff" />
              </div>
            )}
          </div>

          {handle ? (
            <div style={{ display: "flex" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 26px",
                  borderRadius: 999,
                  background: "#cdbfff",
                  color: "#0b0b10",
                  border: "3px solid #0b0b10",
                  transform: "rotate(-2deg)",
                  fontSize: 30,
                  fontWeight: 700,
                }}
              >
                {handle}
              </div>
            </div>
          ) : (
            <div style={{ display: "flex" }} />
          )}
        </div>

        {photo && (
          <div style={{ display: "flex", alignItems: "center", paddingRight: 80 }}>
            <div
              style={{
                display: "flex",
                padding: 14,
                borderRadius: 22,
                background: "white",
                transform: "rotate(3deg)",
                border: "3px solid #0b0b10",
                boxShadow: "8px 8px 0 0 #0b0b10",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} width={400} height={400} style={{ borderRadius: 16, objectFit: "cover" }} alt="" />
            </div>
          </div>
        )}
      </div>
    ),
    { ...CARD, headers: CACHE },
  );
}
