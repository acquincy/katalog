import type { MetadataRoute } from "next";

/**
 * Katalog for sellers, installable to the home screen (IDEA-WP-22-4). Shops
 * have their own manifest under /s/<slug>/ so customers install the shop.
 * Served as a route (not app/manifest.ts) so a shop's own manifest can replace it.
 * GATE: IDEA-WP-22-4
 */
export function GET() {
  const manifest: MetadataRoute.Manifest = {
    id: "/",
    name: "Katalog - your shop on one link",
    short_name: "Katalog",
    description: "Add your products, set your prices and share one link everywhere you sell.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbfaff",
    theme_color: "#fbfaff",
    categories: ["business", "shopping"],
    icons: [
      { src: "/pwa/icon?size=192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon?size=512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon?size=512&maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Add product", url: "/products/new" },
      { name: "Share my shop", url: "/?tab=share" },
    ],
  };
  return Response.json(manifest, {
    headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" },
  });
}
