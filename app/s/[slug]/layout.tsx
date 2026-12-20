import type { Metadata, Viewport } from "next";
import { getPublicShop } from "@/lib/server/store";

type Params = Promise<{ slug: string }>;

/**
 * Every shop page points at the shop's own manifest and icon, so "Add to home
 * screen" installs the shop (its name, its photo), not Katalog. GATE: IDEA-WP-22-4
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
      icon: [{ url: `${base}/app-icon?size=96`, sizes: "96x96", type: "image/png" }],
      apple: [{ url: `${base}/app-icon?size=180`, sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = { themeColor: "#fbfaff" };

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
