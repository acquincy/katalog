"use client";

import { useEffect, useRef } from "react";
import { still } from "@/lib/scrolling";
import { AT_REST, createBounce, ROOF, roofShapes } from "@/lib/roof";
import { cn } from "@/lib/utils";

/*
 * The striped roof that tops every shop (shapes and springs in lib/roof.ts). It drops
 * into place with a bounce when it first comes into view, dips under a finger and
 * springs back, and shivers when a mouse passes. It moves only then: at rest nothing
 * runs. Anyone who asked for less motion gets it still. GATE: IDEA-WP-22-10
 */

/** How hard each thing knocks it, in grid units a second. */
const ARRIVE = 95;
const PASS = 26;

export function Awning({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const roof = ref.current;
    if (!roof) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const paths = Array.from(roof.querySelectorAll<SVGPathElement>("[data-bends]"));
    const bounce = createBounce();
    let frame = 0;
    let last = 0;
    let arriving = 0;
    let gone = false;
    let finger = -1;
    let seam = -1;

    function tick(now: number) {
      bounce.step(Math.min(0.05, (now - last) / 1000));
      last = now;
      roofShapes(bounce.bend).forEach(({ d }, i) => paths[i]?.setAttribute("d", d));
      frame = bounce.awake ? requestAnimationFrame(tick) : 0;
    }
    function wake() {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }

    const across = (e: PointerEvent) => {
      const box = roof.getBoundingClientRect();
      return ((e.clientX - box.left) / box.width) * ROOF.width;
    };
    function press(e: PointerEvent) {
      if (calm.matches || e.button !== 0) return;
      finger = e.pointerId;
      bounce.press(across(e));
      wake();
    }
    function move(e: PointerEvent) {
      if (calm.matches) return;
      if (e.pointerId === finger) return bounce.press(across(e));
      if (e.pointerType !== "mouse" || finger !== -1) return;
      // one light knock for each stripe the mouse crosses
      const next = Math.floor((across(e) / ROOF.width) * 9);
      if (next === seam) return;
      seam = next;
      bounce.knock(PASS, across(e));
      wake();
    }
    function release(e: PointerEvent) {
      if (e.pointerId !== finger) return;
      finger = -1;
      bounce.release();
    }
    const leave = () => {
      seam = -1;
    };

    const watcher = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      if (calm.matches) return;
      // just as it finishes swinging down (roof-down in globals.css)
      arriving = window.setTimeout(async () => {
        // and never while the page is still moving
        await still();
        if (gone) return;
        bounce.knock(ARRIVE);
        wake();
      }, 260);
    });
    watcher.observe(roof);
    roof.addEventListener("pointerdown", press);
    roof.addEventListener("pointerleave", leave);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(arriving);
      watcher.disconnect();
      roof.removeEventListener("pointerdown", press);
      roof.removeEventListener("pointerleave", leave);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);

  return (
    <svg
      ref={ref}
      aria-hidden
      data-roof
      viewBox={`0 0 ${ROOF.width} ${ROOF.height}`}
      preserveAspectRatio="none"
      className={cn("block h-[54px] w-full cursor-pointer overflow-visible", className)}
    >
      {roofShapes(AT_REST).map(({ key, d, fill, line }) => (
        <path
          key={key}
          data-bends
          d={d}
          fill={fill ?? "none"}
          stroke={line ? "#0b0b10" : undefined}
          strokeWidth={line ? 1.5 : undefined}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {/* the pole the canvas hangs from */}
      <rect x="7" y="0.75" width="346" height="6.5" rx="2" fill="#5b34d9" stroke="#0b0b10" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <rect x="12" y="2.2" width="336" height="1.5" fill="#a78ffb" />
    </svg>
  );
}
