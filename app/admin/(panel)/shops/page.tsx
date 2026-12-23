import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Suspense } from "react";
import { Empty, PanelSkeleton, Title } from "@/components/admin/parts";
import { ShopAvatar } from "@/components/shop-avatar";
import { timeAgo } from "@/lib/catalog";
import { getAdminShops } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Shops" };

export default function AdminShopsPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Shops />
    </Suspense>
  );
}

async function Shops() {
  const { shops, now } = await getAdminShops();
  return (
    <>
      <Title count={shops.length}>Shops</Title>
      {shops.length === 0 ? (
        <Empty>No shops yet</Empty>
      ) : (
        <ul className="grid gap-3.5 lg:grid-cols-2">
          {shops.map((s) => {
            const waiting = [s, ...s.products].filter((i) => i.needsReview).length;
            const live = s.products.filter((p) => p.live).length;
            return (
              <li key={s.id}>
                <Link
                  href={`/admin/shops/${s.id}`}
                  className="sticker flex items-center gap-3 rounded-xl bg-card p-3.5 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
                >
                  <ShopAvatar shop={s.shop} className="size-12 text-base" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{s.title}</span>
                    <span className="block truncate text-sm text-muted-foreground">
                      @{s.shop.slug} · {live} live · opened {timeAgo(s.shop.created_at, now)}
                    </span>
                  </span>
                  {s.takenDown ? (
                    <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">Taken down</span>
                  ) : (
                    waiting > 0 && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">{waiting} to review</span>
                  )}
                  <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
