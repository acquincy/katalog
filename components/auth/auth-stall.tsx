"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { StallScene } from "@/components/landing/stall-scene";

/*
 * The landing page's 3D stall, standing beside the sign-in forms on wide screens.
 * Each form is a stop in its story: signing in, the shop is open; signing up, the
 * shelves fill; checking the email, the link runs through every app. Phones have
 * the form alone and never fetch the 3D. GATE: IDEA-WP-22-8
 */

const STOP: Record<string, number> = { "/sign-in": 0, "/sign-up": 2, "/verify-email": 3 };

type Connection = { saveData?: boolean };

export function AuthStall() {
  const goal = STOP[usePathname()] ?? 0;
  const to = useRef(goal);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wake = useRef(() => {});

  useEffect(() => {
    to.current = goal;
    wake.current();
  }, [goal]);

  useEffect(() => {
    const box = stage.current;
    const surface = canvas.current;
    if (!box || !surface) return;
    const wide = window.matchMedia("(min-width: 1024px)");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if ((navigator as Navigator & { connection?: Connection }).connection?.saveData) return;

    let scene: StallScene | null = null;
    let closed = false;
    let asked = false;
    let frame = 0;
    let last = 0;
    let p = to.current;
    const pointer = { x: 0, y: 0 };

    // the floor ends a little above the bottom of the panel
    const measure = () => scene?.resize(box.clientWidth, box.clientHeight - 36, box.clientHeight);
    function tick(now: number) {
      frame = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      // an even walk between stops, so the shop is seen folding and filling
      const step = dt * 1.15;
      p = Math.abs(to.current - p) <= step ? to.current : p + Math.sign(to.current - p) * step;
      scene?.render(p, now / 1000, dt, pointer);
      request();
    }
    function request() {
      if (!frame && !closed && scene && wide.matches) frame = requestAnimationFrame(tick);
    }
    wake.current = request;

    async function load() {
      if (asked || closed || !wide.matches || !surface) return;
      asked = true;
      try {
        const { createStallScene } = await import("@/components/landing/stall-scene");
        const made = await createStallScene(surface, { stacked: true });
        if (closed) return made.dispose();
        scene = made;
        measure();
        scene.render(p, performance.now() / 1000, 0, pointer);
        box?.setAttribute("data-live", "");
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
    const onPress = (e: PointerEvent) => {
      const r = box.getBoundingClientRect();
      scene?.poke(e.clientX - r.left, e.clientY - r.top);
    };
    const onWide = () => {
      load();
      request();
    };
    const sizer = new ResizeObserver(measure);
    sizer.observe(box);
    wide.addEventListener("change", onWide);
    window.addEventListener("pointermove", onMove);
    box.addEventListener("pointerdown", onPress);
    surface.addEventListener("webglcontextlost", lost);
    const waiting = window.setTimeout(load, 150);

    return () => {
      closed = true;
      wake.current = () => {};
      window.clearTimeout(waiting);
      cancelAnimationFrame(frame);
      sizer.disconnect();
      wide.removeEventListener("change", onWide);
      window.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerdown", onPress);
      surface.removeEventListener("webglcontextlost", lost);
      box.removeAttribute("data-live");
      scene?.dispose();
    };
  }, []);

  return (
    <div ref={stage} aria-hidden className="auth-stage group/stage absolute inset-x-0 -top-20 bottom-0 -z-10 hidden overflow-hidden lg:block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/landing/stall.webp"
        alt=""
        width={1000}
        height={1000}
        loading="lazy"
        className="stall-poster pointer-events-none absolute max-w-none select-none group-data-live/stage:opacity-0"
      />
      <canvas ref={canvas} className="pointer-events-none absolute inset-0 size-full opacity-0 group-data-live/stage:opacity-100" />
    </div>
  );
}
