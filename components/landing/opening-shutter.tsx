"use client";

import { useEffect, useRef } from "react";
import { still } from "@/lib/scrolling";

/** How long the shutter is seen closed before it opens, in milliseconds. */
const PAUSE = 1400;

/**
 * The shutter over the shop at the foot of the page. It is down when the visitor gets
 * there, waits a moment, then rolls all the way up by itself, once. It is not tied to
 * the scroll, and does not start while the page is still moving, so scrolling stays
 * smooth. GATE: IDEA-WP-22-11, IDEA-WP-22-12
 */
export function OpeningShutter({ children }: { children: React.ReactNode }) {
  const shutter = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = shutter.current;
    // what is watched is the opening it covers, which stays put while the shutter moves
    const opening = el?.parentElement;
    if (!el || !opening) return;
    let timer = 0;
    let turn = 0;

    const watcher = new IntersectionObserver(
      ([seen]) => {
        // most of it is on show, or it fills most of a very short screen
        const there =
          seen.intersectionRatio >= 0.7 || seen.intersectionRect.height >= (seen.rootBounds?.height ?? Infinity) * 0.6;
        if (!there) {
          // scrolled past before it opened: wait for the next time
          window.clearTimeout(timer);
          timer = 0;
          turn++;
        } else if (!timer) {
          const mine = turn;
          timer = window.setTimeout(async () => {
            await still(2500);
            if (mine !== turn) return;
            el.setAttribute("data-open", "");
            watcher.disconnect();
          }, PAUSE);
        }
      },
      { threshold: [0, 0.3, 0.5, 0.7, 0.9] },
    );
    watcher.observe(opening);
    return () => {
      turn++;
      window.clearTimeout(timer);
      watcher.disconnect();
    };
  }, []);

  return (
    <div ref={shutter} aria-hidden className="shutter pointer-events-none absolute inset-0">
      {children}
    </div>
  );
}
