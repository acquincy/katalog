/**
 * The Katalog mark on a 32 x 32 grid: a K drawn from three crescent moons. The
 * stem is one moon; the arm and the leg are two more whose roots sink into the
 * stem, so the three blend like brushstrokes. White on a purple tile, or white
 * on black. One source for the in-app mark, the PNG icons and the static SVGs.
 */
export const LOGO = {
  purple: "#5b34d9",
  black: "#0b0b10",
  /** stem, upper arm, lower leg: each the space between two curves meeting at tapered tips */
  strokes: [
    "M12.7 3.4Q3 17 12.3 28.7Q10.5 15.6 12.7 3.4Z",
    "M10.4 17.6Q13.4 6.4 25.6 3.4Q18.6 11.4 10.4 17.6Z",
    "M11.2 15.2Q14.2 27.6 26.4 28.7Q19.9 19 11.2 15.2Z",
  ],
  /** sets the K large in the tile: it nearly fills it (Sticker, IDEA-WP-22-5) */
  transform: "translate(16 16) scale(1.02) translate(-16.6 -16)",
} as const;

/**
 * Katalog's own link preview. Chat apps remember a picture by its address, so
 * raise `v` whenever the picture changes.
 */
export const LOGO_PREVIEW = { url: "/preview.png?v=2", width: 1200, height: 630, alt: "Katalog" };

export type LogoTone = "purple" | "black";

/** The full mark as a standalone SVG string, e.g. for public/icon.svg. */
export function logoSvg({ tone = "purple", size }: { tone?: LogoTone; size?: number } = {}): string {
  const dims = size ? ` width="${size}" height="${size}"` : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"${dims}>` +
    `<rect width="32" height="32" rx="7" fill="${LOGO[tone]}"/>` +
    `<g fill="#fff" transform="${LOGO.transform}">${LOGO.strokes.map((d) => `<path d="${d}"/>`).join("")}</g>` +
    `</svg>`
  );
}
