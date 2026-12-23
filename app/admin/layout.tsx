import type { Metadata } from "next";

/** Katalog's own back office. Never listed by search engines. GATE: IDEA-WP-22-18 */
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Katalog admin" },
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
