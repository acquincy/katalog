"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** The id a section's row carries, so a chip can scroll to it. */
export function sectionId(name: string): string {
  return `section-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * A row of cards that slides sideways and snaps to each card. On wider screens
 * arrows appear at the ends while there is more to see. Pass `<li>` children.
 */
export function Rail({ children, label, className }: { children: React.ReactNode; label: string; className?: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEnds({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const slide = (by: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: by * el.clientWidth * 0.8, behavior: "smooth" });
  };

  return (
    <div className={cn("group/rail relative", className)}>
      <ul
        ref={track}
        onScroll={measure}
        aria-label={label}
        className={cn(
          "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 sm:-mx-5 sm:scroll-px-5 sm:px-5 md:-mx-8 md:scroll-px-8 md:px-8",
          "*:w-[44%] *:shrink-0 *:snap-start sm:*:w-[30%] lg:*:w-[23%]",
        )}
      >
        {children}
      </ul>
      {!ends.start && (
        <RailArrow side="left" onClick={() => slide(-1)}>
          <ChevronLeft className="size-5" />
        </RailArrow>
      )}
      {!ends.end && (
        <RailArrow side="right" onClick={() => slide(1)}>
          <ChevronRight className="size-5" />
        </RailArrow>
      )}
    </div>
  );
}

function RailArrow({ side, onClick, children }: { side: "left" | "right"; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous" : "Next"}
      className={cn(
        "absolute top-[38%] z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-ink-sheen text-white transition-transform hover:scale-105 active:scale-95 md:grid",
        side === "left" ? "-left-3" : "-right-3",
      )}
    >
      {children}
    </button>
  );
}

/**
 * The section bar: one chip per section, sliding sideways when there are many.
 * A tap scrolls to that section; the chip of the section in view lights up.
 */
export function SectionChips({ names, className }: { names: string[]; className?: string }) {
  const [active, setActive] = useState(names[0] ?? "");
  const bar = useRef<HTMLDivElement>(null);

  // the lit chip is the last section whose heading has passed just under the bar
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = Math.max((bar.current?.getBoundingClientRect().bottom ?? 0) + 24, window.innerHeight * 0.35);
      let current = names[0];
      for (const name of names) {
        const el = document.getElementById(sectionId(name));
        if (el && el.getBoundingClientRect().top <= line) current = name;
      }
      // at the very bottom, the last section wins even if it is short
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = names.at(-1) ?? current;
      if (current) setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [names]);

  // keep the lit chip in view inside the bar
  useEffect(() => {
    const el = bar.current;
    const chip = el?.querySelector<HTMLElement>(`[data-chip="${CSS.escape(active)}"]`);
    if (el && chip) el.scrollTo({ left: chip.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  }, [active]);

  return (
    <div
      ref={bar}
      className={cn(
        "no-scrollbar relative -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5 md:-mx-8 md:px-8",
        className,
      )}
    >
      {names.map((name) => {
        const on = name === active;
        return (
          <button
            key={name}
            type="button"
            data-chip={name}
            aria-current={on || undefined}
            onClick={() => {
              const section = document.getElementById(sectionId(name));
              if (!section) return;
              setActive(name);
              // land the heading just under the bar, whatever sticks above it
              const under = stuckBottom(bar.current) + 12;
              window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - under, behavior: "smooth" });
            }}
            className={cn(
              "h-10 shrink-0 rounded-lg px-4.5 text-sm font-bold whitespace-nowrap transition-all active:scale-95",
              on
                ? "bg-ink-sheen text-white"
                : "bg-metal text-foreground/70 hover:text-foreground",
            )}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}

/** Where the bottom of the sticky bar holding `el` sits once it is stuck. */
function stuckBottom(el: HTMLElement | null): number {
  for (let node = el; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (style.position === "sticky") {
      const top = node.getBoundingClientRect().top;
      const offset = node.getBoundingClientRect().bottom - (el?.getBoundingClientRect().bottom ?? 0);
      return (parseFloat(style.top) || 0) + (node.getBoundingClientRect().bottom - top) - offset;
    }
  }
  return el?.getBoundingClientRect().bottom ?? 0;
}
