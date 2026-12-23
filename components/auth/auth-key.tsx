"use client";

import { useEffect, useRef } from "react";
import type { KeyScene } from "@/components/auth/key-scene";
import { createPace, scrolling, still } from "@/lib/scrolling";
import { followForm, keyAt, OPENED } from "@/lib/shop-key";
import { cn } from "@/lib/utils";

/*
 * The 3D key and the shop it opens, on the violet half of the sign-in screens. It unlocks
 * the shop and locks it again, round after round (lib/shop-key.ts). A still
 * picture stands in until it loads, and for good without WebGL, with "reduce motion" or
 * with data saving on. GATE: IDEA-WP-22-13
 */

type Connection = { saveData?: boolean };

/** Milliseconds between frames on a phone while the key only floats or rests: half are plenty. */
const IDLE = 33;

export function AuthKey({ className }: { className?: string }) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = stage.current;
    const surface = canvas.current;
    if (!box || !surface) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((navigator as Navigator & { connection?: Connection }).connection?.saveData) return;

    const touch = window.matchMedia("(pointer: coarse)");
    const pace = createPace();
    const pointer = { x: 0, y: 0 };
    let scene: KeyScene | null = null;
    let closed = false;
    let seen = true;
    let frame = 0;
    let last = 0;
    let clock = 0;
    /** seconds into the loop, and whether a form is being sent, which holds the shop open */
    let round = 0;
    let sending = false;
    let p = 0;

    function tick(now: number) {
      frame = 0;
      if (scrolling()) return request();
      const moving = p !== keyAt(round);
      if (!moving && touch.matches && now - last < IDLE - 4) return request();
      const gap = now - last;
      const dt = Math.min(0.05, gap / 1000 || 0.016);
      last = now;
      if (moving && gap < 250) {
        const level = pace.frame(gap);
        if (level) scene?.soften(level);
      }
      // real time, however long the frame took: a slow phone gets the same loop
      const passed = Math.min(0.25, gap / 1000 || 0.016);
      round = sending ? OPENED : round + passed;
      const to = keyAt(round);
      // it follows the loop, and hurries when a form is sent, so the shop opens before the next page comes
      const step = passed * (sending ? 2.1 : 1.25);
      p = Math.abs(to - p) <= step ? to : p + Math.sign(to - p) * step;
      clock += dt;
      scene?.render(p, clock, dt, pointer);
      request();
    }
    function request() {
      if (!frame && !closed && seen && scene) frame = requestAnimationFrame(tick);
    }

    const unfollow = followForm((now) => {
      sending = now;
    });
    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      request();
    });
    watcher.observe(box);
    const sizer = new ResizeObserver(() => {
      if (!scene || !box.clientWidth) return;
      scene.resize(box.clientWidth);
      scene.render(p, clock, 0, pointer);
    });
    sizer.observe(box);

    async function load() {
      if (!surface || !box || closed) return;
      try {
        const { createKeyScene } = await import("@/components/auth/key-scene");
        await still();
        const made = await createKeyScene(surface);
        if (closed) return made.dispose();
        scene = made;
        scene.resize(box.clientWidth);
        scene.render(p, clock, 0, pointer);
        box.setAttribute("data-live", "");
        request();
      } catch {
        // no WebGL here: the still picture stays
      }
    }
    const lost = () => {
      scene = null;
      box.removeAttribute("data-live");
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onTap = (e: MouseEvent) => {
      const r = box.getBoundingClientRect();
      // a twirl needs the key outside, so the wait starts over
      if (scene?.poke(e.clientX - r.left, e.clientY - r.top) && p < 0.3) round = 0;
    };
    window.addEventListener("pointermove", onMove);
    box.addEventListener("click", onTap);
    surface.addEventListener("webglcontextlost", lost);
    const waiting = window.setTimeout(load, 150);

    return () => {
      closed = true;
      unfollow();
      window.clearTimeout(waiting);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener("pointermove", onMove);
      box.removeEventListener("click", onTap);
      surface.removeEventListener("webglcontextlost", lost);
      box.removeAttribute("data-live");
      scene?.dispose();
    };
  }, []);

  return (
    <div ref={stage} aria-hidden className={cn("group/key absolute aspect-square select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/landing/key.webp" alt="" width={1000} height={1000} className="pointer-events-none absolute inset-0 size-full max-w-none group-data-live/key:opacity-0" />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full opacity-0 group-data-live/key:opacity-100" />
    </div>
  );
}
