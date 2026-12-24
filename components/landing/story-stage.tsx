"use client";

import { useEffect, useRef } from "react";
import { createPace, scrolling, still as whenStill } from "@/lib/scrolling";
import type { StallScene } from "./stall-scene";

/*
 * The scrolling story on the landing page. The stage stays put while the page scrolls
 * behind it, and the sky it stands in front of turns from morning towards dusk. How far
 * it has gone (1 to 4: the open shop, stop 0, is the page's own roof and shelf) picks the
 * words and drives the 3D stall. The 3D part is fetched only after the page has painted.
 * Until then, and for anyone who asked for less motion or less data or whose browser has
 * no WebGL, a still picture stands in its place.
 * The stage is as tall as the screen gets once a phone's address bar has slid away, and
 * what stands on it is fitted to the height with the bar showing, so nothing resizes or
 * comes up short halfway through a scroll.
 * GATE: IDEA-WP-22-7, IDEA-WP-22-11, IDEA-WP-22-12
 */

/** The first and last stops told here. */
const FIRST = 1;
const LAST = 4;

type Connection = { saveData?: boolean };

/** Milliseconds between frames on a phone once the scroll has settled. */
const IDLE = 32;

export function StoryStage({ chapters }: { chapters: React.ReactNode[] }) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const outer = section.current;
    const box = stage.current;
    const surface = canvas.current;
    if (!outer || !box || !surface) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (still.matches) return; // the CSS lays the chapters out one after another

    const words = Array.from(box.querySelectorAll<HTMLElement>("[data-chapter]"));
    const fit = box.querySelector<HTMLElement>("[data-fit]");
    const touch = window.matchMedia("(pointer: coarse)");
    const pace = createPace();
    let scene: StallScene | null = null;
    let closed = false;
    let seen = true;
    let frame = 0;
    let last = 0;
    /** the stall's own time, in seconds: it stops when the drawing does, so nothing jumps */
    let clock = 0;
    let p = -1;
    let shown = -1;
    const pointer = { x: 0, y: 0 };

    /** where the page is when the stage comes to rest, and how far it scrolls from there; measured
        only when sizes change, because measuring on every frame holds up the scroll */
    let start = 0;
    let travel = 0;
    const goal = () => (travel > 0 ? FIRST + Math.min(1, Math.max(0, (window.scrollY - start) / travel)) * (LAST - FIRST) : FIRST);

    function setWords() {
      const near = Math.round(p);
      const next = Math.abs(p - near) < 0.32 ? near : -1;
      if (next === shown) return;
      shown = next;
      words.forEach((word, i) => {
        const stop = i + FIRST;
        word.toggleAttribute("data-on", stop === next);
        word.toggleAttribute("data-past", stop < p);
        word.inert = stop !== next;
      });
    }

    function measure() {
      if (!box || !outer) return;
      const { clientWidth: w, clientHeight: h } = box;
      travel = outer.offsetHeight - h;
      start = outer.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(box).top) || 0);
      // an app's own bar can shorten the screen mid-scroll: the stall is drawn smaller to fit, and
      // the page's lengths stay as they were, so nothing jumps. GATE: IDEA-WP-22-22
      const top = parseFloat(getComputedStyle(box).top) || 0;
      scene?.resize(w, Math.min(fit?.offsetHeight || h, Math.max(380, window.innerHeight - top)), h);
    }

    function tick(now: number) {
      frame = 0;
      const to = goal();
      const moving = p !== to;
      // the stage is only being carried off or on: it can hold still for that
      if (!moving && scene && scrolling()) return request();
      // standing still, the stall only sways: half the frames are plenty, and the phone stays cool
      if (!moving && touch.matches && now - last < IDLE - 4) return request();
      const gap = now - last;
      const dt = Math.min(0.05, gap / 1000 || 0.016);
      last = now;
      if (scene && moving && gap < 250) {
        const level = pace.frame(gap);
        if (level) scene.soften(level);
      }
      const before = p;
      // real time, however long the frame took: a slow phone must not trail behind the finger
      p = p < 0 ? to : p + (to - p) * (1 - Math.exp(-Math.min(0.4, gap / 1000 || 0.016) * 9));
      if (Math.abs(to - p) < 0.0005) p = to;
      if (p !== before) setWords();
      clock += dt;
      scene?.render(p, clock, dt, pointer);
      // with no 3D there is nothing to move once the scroll has settled
      if (seen && !closed && (scene || p !== to)) request();
    }
    function request() {
      if (!frame && !closed) frame = requestAnimationFrame(tick);
    }

    const watcher = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) request();
    });
    watcher.observe(box);
    /** some phone browsers report their tallest screen too short: grow once if so, never shrink */
    let widest = window.innerWidth;
    let grown = 0;
    const fill = () => {
      if (window.innerWidth !== widest) {
        widest = window.innerWidth;
        grown = 0;
        outer.style.removeProperty("--stage-full");
      }
      measure();
      request();
      const needs = window.innerHeight - (parseFloat(getComputedStyle(box).top) || 0);
      if (needs <= Math.max(grown, box.offsetHeight) + 1) return;
      grown = needs;
      outer.style.setProperty("--stage-full", `${needs}px`);
    };
    window.addEventListener("resize", fill, { passive: true });
    const sizer = new ResizeObserver(() => {
      measure();
      request();
    });
    measure();
    sizer.observe(box);
    sizer.observe(outer);
    // what stands above can grow too, and moves the stage down when it does
    if (outer.parentElement) sizer.observe(outer.parentElement);
    const onScroll = () => seen && request();
    window.addEventListener("scroll", onScroll, { passive: true });

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = box.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    };
    const onTap = (e: MouseEvent) => {
      if ((e.target as Element).closest("a, button")) return;
      const r = box.getBoundingClientRect();
      scene?.poke(e.clientX - r.left, e.clientY - r.top);
    };
    box.addEventListener("pointermove", onMove);
    box.addEventListener("click", onTap);

    const saving = (navigator as Navigator & { connection?: Connection }).connection?.saveData;
    async function load() {
      if (!surface || closed) return;
      try {
        const { createStallScene } = await import("./stall-scene");
        // building it takes a moment, so never while a finger is moving the page
        await whenStill();
        const made = await createStallScene(surface);
        await whenStill();
        if (closed) return made.dispose();
        scene = made;
        measure();
        scene.render(Math.max(FIRST, p), clock, 0, pointer);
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
    surface.addEventListener("webglcontextlost", lost);
    const waiting = saving ? 0 : window.setTimeout(load, 150);

    return () => {
      closed = true;
      window.clearTimeout(waiting);
      cancelAnimationFrame(frame);
      watcher.disconnect();
      sizer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", fill);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("click", onTap);
      surface.removeEventListener("webglcontextlost", lost);
      box.removeAttribute("data-live");
      scene?.dispose();
    };
  }, []);

  return (
    <section ref={section} id="how" className="story relative scroll-mt-[60px]">
      <div ref={stage} className="story-stage group/stage sticky overflow-hidden motion-reduce:static">
        <span data-fit aria-hidden className="invisible absolute h-(--stage-h) w-0" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/landing/story.webp"
          alt=""
          width={1200}
          height={1000}
          loading="lazy"
          className="stall-poster story-poster pointer-events-none absolute max-w-none select-none group-data-live/stage:opacity-0"
        />
        <canvas
          ref={canvas}
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full opacity-0 group-data-live/stage:opacity-100 motion-reduce:hidden"
        />

        {chapters.map((chapter, i) => (
          <div
            key={i}
            data-chapter
            data-on={i === 0 ? "" : undefined}
            className="story-words text-ink"
          >
            <div className="mx-auto w-full max-w-6xl px-5 md:px-8">
              <div className="story-flap min-[900px]:max-w-[31rem]">{chapter}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
