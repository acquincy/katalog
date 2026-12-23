import { Suspense } from "react";
import { AdminNav } from "@/components/admin/nav";
import { getReviewQueue } from "@/lib/server/admin";

async function Nav() {
  return <AdminNav waiting={(await getReviewQueue()).length} />;
}

/** The bar on every admin screen. It guards nothing: each page's own reads do. GATE: IDEA-WP-22-18 */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh overflow-x-clip">
      <Suspense fallback={<div className="h-[104px] md:h-16" />}>
        <Nav />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl px-4 pt-5 pb-16 sm:px-5 md:px-8 md:pt-7">{children}</main>
    </div>
  );
}
