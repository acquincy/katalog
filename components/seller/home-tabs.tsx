"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type HomeTab = "products" | "share";

/**
 * The two tabs under the shop card, as two pills: the one in view is ink, the
 * other white with the ink outline. On Products a violet Add pill sits at the
 * far end of the row. Both panels stay mounted, so switching is instant; the
 * address follows along (?tab=share). GATE: IDEA-WP-22-5
 */
export function HomeTabs({
  initial,
  products,
  share,
}: {
  initial: HomeTab;
  products: React.ReactNode;
  share: React.ReactNode;
}) {
  const [tab, setTab] = useState<HomeTab>(initial);

  function pick(next: HomeTab) {
    setTab(next);
    window.history.replaceState(null, "", next === "share" ? "/?tab=share" : "/");
  }

  const tabs = [
    { id: "products" as const, label: "Products" },
    { id: "share" as const, label: "Share" },
  ];

  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-3 pt-4 pb-3.5">
        <div role="tablist" aria-label="Your shop" className="flex shrink-0 gap-1.5">
          {tabs.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`tab-${t.id}`}
                aria-selected={active}
                aria-controls={`panel-${t.id}`}
                onClick={() => pick(t.id)}
                className={cn(
                  // 38px pills with a 44px tap area
                  "relative h-[38px] rounded-full px-3.5 text-sm font-semibold outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-[3px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95",
                  active ? "bg-ink text-white" : "ink-line bg-card text-ink hover:bg-secondary",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {tab === "products" && (
          <Link
            href="/products/new"
            className="mr-[3px] inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-primary pr-4 pl-3 text-sm font-semibold text-white outline-none transition-transform hover:bg-primary/92 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95"
          >
            <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />
            Add
          </Link>
        )}
      </div>

      <div role="tabpanel" id="panel-products" aria-labelledby="tab-products" hidden={tab !== "products"}>
        {products}
      </div>
      <div role="tabpanel" id="panel-share" aria-labelledby="tab-share" hidden={tab !== "share"}>
        {share}
      </div>
    </>
  );
}
