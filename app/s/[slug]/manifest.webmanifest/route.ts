import type { MetadataRoute } from "next";
import { getPublicShop } from "@/lib/server/store";

/**
 * Each shop installs as its own app (IDEA-WP-22-4): a customer who adds it to
 * their home screen gets the shop's name under the K logo, and it opens on the shop.
 * GATE: IDEA-WP-22-4
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return new Response("Not found", { status: 404 });
  const { shop } = data;
  const base = `/s/${shop.slug}`;
  // Every shop wears Katalog's K logo on the home screen; the label is the shop's name. GATE: IDEA-WP-22-6
  const icon = (size: number, purpose: "any" | "maskable" = "any") => ({
    src: `/pwa/icon?size=${size}${purpose === "maskable" ? "&maskable=1" : ""}`,
    sizes: `${size}x${size}`,
    type: "image/png",
    purpose,
  });
  const manifest: MetadataRoute.Manifest = {
    id: base,
    name: shop.name,
    short_name: shortName(shop.name),
    description: shop.tagline || `Shop ${shop.name}. Order on WhatsApp.`,
    start_url: base,
    // start_url must sit inside the scope, and Next serves the shop without a trailing slash.
    scope: base,
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f0ff",
    theme_color: "#7350ec",
    categories: ["shopping"],
    icons: [icon(192), icon(512), icon(512, "maskable")],
  };
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}

/** The label under the home-screen icon: whole words that fit in about 12 characters. */
function shortName(name: string): string {
  if (name.length <= 12) return name;
  let out = "";
  for (const word of name.split(/\s+/)) {
    const next = out ? `${out} ${word}` : word;
    if (next.length > 12) break;
    out = next;
  }
  // "Big Daddy" over "Big"; a first word that is too long is cut.
  return out.length >= 4 ? out : name.slice(0, 12).trim();
}
