"use client";

import { Package, Send } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export type HomeTab = "products" | "share";

/**
 * The two tabs under the shop header. Both panels stay mounted, so switching
 * is instant; the address follows along (?tab=share) for refresh and back.
 */
export function HomeTabs({
  initial,
  count,
  products,
  share,
}: {
  initial: HomeTab;
  count: number;
  products: React.ReactNode;
  share: React.ReactNode;
}) {
  const [tab, setTab] = useState<HomeTab>(initial);

  function pick(next: HomeTab) {
    setTab(next);
    window.history.replaceState(null, "", next === "share" ? "/?tab=share" : "/");
  }

  const tabs = [
    { id: "products" as const, label: "Products", icon: Package, badge: count },
    { id: "share" as const, label: "Share", icon: Send, badge: null },
  ];

  return (
    <>
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-4 bg-background/85 px-4 py-3 backdrop-blur-xl sm:-mx-5 sm:px-5 md:-mx-8 md:px-8">
        <div
          role="tablist"
          aria-label="Your shop"
          className="relative mx-auto grid max-w-md grid-cols-2 rounded-lg bg-card p-1.5 shadow-soft ring-1 ring-foreground/5"
        >
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-lg bg-ink-sheen transition-transform duration-300 ease-out"
            style={{ transform: tab === "share" ? "translateX(100%)" : undefined }}
          />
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
                  "relative z-10 flex h-12 items-center justify-center gap-2 rounded-lg text-[15px] font-bold transition-colors duration-300",
                  active ? "text-white" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <t.icon className={cn("size-5 transition-transform duration-300", active && t.id === "share" && "-rotate-12")} />
                {t.label}
                {t.badge !== null && (
                  <span
                    className={cn(
                      "min-w-6 rounded-full px-1.5 text-xs leading-5 tabular-nums transition-colors",
                      active ? "bg-primary text-white" : "bg-metal text-foreground/70",
                    )}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" id="panel-products" aria-labelledby="tab-products" hidden={tab !== "products"} className="pt-2">
        {products}
      </div>
      <div role="tabpanel" id="panel-share" aria-labelledby="tab-share" hidden={tab !== "share"} className="pt-2">
        {share}
      </div>
    </>
  );
}
