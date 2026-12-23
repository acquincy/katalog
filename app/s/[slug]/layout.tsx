import type { Metadata, Viewport } from "next";
import { getPublicShop } from "@/lib/server/store";

type Params = Promise<{ slug: string }>;

/**
 * Every shop page points at the shop's own manifest, so "Add to home screen"
 * installs the shop under its own name (GATE: IDEA-WP-22-4). The tab and
 * home-screen icon are Katalog's K logo, like every other page (GATE: IDEA-WP-22-6).
 */
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return {};
  const base = `/s/${data.shop.slug}`;
  return {
    manifest: `${base}/manifest.webmanifest`,
    applicationName: data.shop.name,
    appleWebApp: { capable: true, title: data.shop.name, statusBarStyle: "default" },
    icons: {
      icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
      apple: [{ url: "/pwa/icon?size=180", sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = { themeColor: "#7350ec" };

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
