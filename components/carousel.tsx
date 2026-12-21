"use client";

import { Children, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A row of large cards that swipes sideways and snaps card by card, with dots
 * underneath showing where you are. On wide screens the cards sit in a grid
 * instead and the dots go. Used for products on the seller's home screen and in
 * the customer's shop. GATE: IDEA-WP-22-5
 */
export function Carousel({
  children,
  label,
  className,
}: {
  /** one <li> per card */
  children: React.ReactNode;
  /** what the row holds, for screen readers: "Products" */
  label: string;
  /** on the list itself: how far it bleeds to the screen edge, and the grid on wide screens */
  className?: string;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const count = Children.count(children);

  function onScroll() {
    const el = ref.current;
    if (!el || el.children.length === 0) return;
    const kids = Array.from(el.children) as HTMLElement[];
    // the last card cannot reach the left edge, so the end of the row counts as the last dot
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 4) return setIndex(kids.length - 1);
    const first = kids[0].offsetLeft;
    let best = 0;
    let distance = Infinity;
    kids.forEach((kid, i) => {
      const d = Math.abs(kid.offsetLeft - first - el.scrollLeft);
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    setIndex(best);
  }

  const shown = Math.min(index, count - 1);

  return (
    <div>
      <ul
        ref={ref}
        onScroll={onScroll}
        aria-label={label}
        className={cn("no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto overscroll-x-contain pt-0.5 pb-2", className)}
      >
        {children}
      </ul>
      {count > 1 && (
        <div aria-hidden className="mt-3 flex h-2 items-center justify-center gap-1.5 md:hidden">
          {count <= 8 ? (
            Array.from({ length: count }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-[7px] rounded-full transition-[width,background-color] duration-200",
                  i === shown ? "w-[18px] bg-ink" : "w-[7px] bg-card shadow-[inset_0_0_0_1.5px_var(--ink)]",
                )}
              />
            ))
          ) : (
            <span className="text-xs font-semibold text-muted-foreground tabular-nums">
              {shown + 1} / {count}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
