/*
 * Keeps heavy drawing out of the way of a moving page. GATE: IDEA-WP-22-11
 */

let movedAt = -Infinity;
let listening = false;

function listen() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  // capture: rows that slide sideways count too
  window.addEventListener("scroll", () => (movedAt = performance.now()), { passive: true, capture: true });
}

/** True while anything on the page is scrolling, and for a moment after. */
export function scrolling(rest = 140): boolean {
  listen();
  return performance.now() - movedAt < rest;
}

/** Resolves once the page has been still for a moment, or after `most` milliseconds. */
export async function still(most = 4000): Promise<void> {
  const until = performance.now() + most;
  while (scrolling(220) && performance.now() < until) await new Promise((done) => setTimeout(done, 80));
}

/** Pixels drawn for each pixel of the page: sharp, but never more than `most` in all. */
export function sharpness(width: number, height: number, most: number): number {
  const screen = (typeof window === "undefined" ? 1 : window.devicePixelRatio) || 1;
  return Math.max(1, Math.min(screen, 2, Math.sqrt(most / Math.max(1, width * height))));
}

/**
 * Watches how long frames take and says how sharp the drawing can be, from 1 (as asked)
 * downwards. If drawing less does not help, something else is slow (a phone saving its
 * battery, say), so it goes back to full and stops trying.
 */
export function createPace() {
  const SLOW = 24;
  const LEAST = 0.55;
  let level = 1;
  let settled = false;
  let frames = 0;
  let sum = 0;
  let before = 0;

  return {
    /** takes one frame's length in milliseconds; returns the new level when it changes */
    frame(ms: number): number | null {
      if (settled) return null;
      frames++;
      sum += Math.min(ms, 120);
      if (frames < 16) return null;
      const mean = sum / frames;
      frames = sum = 0;
      if (before && mean > before * 0.92) {
        settled = true;
        if (level === 1) return null;
        return (level = 1);
      }
      if (mean <= SLOW) {
        before = 0;
        return null;
      }
      if (level <= LEAST) {
        settled = true;
        return null;
      }
      before = mean;
      return (level = Math.max(LEAST, level * 0.78));
    },
  };
}
