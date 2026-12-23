/**
 * Counting what customers do, without knowing who they are. The browser remembers what it has
 * already counted today and tells the server only the first time, so the server can keep plain
 * daily totals: no cookie, no id, nothing about the person. GATE: IDEA-WP-22-20
 */
export type Step = "front" | "visit" | "product" | "cart" | "buy" | "reached";

/** Getting to a step means having done these too: a cart kept from yesterday still counts as a visit today. */
const IMPLIES: Record<Step, Step[]> = {
  front: ["front"],
  visit: ["visit"],
  product: ["visit", "product"],
  cart: ["visit", "product", "cart"],
  buy: ["visit", "product", "cart", "buy", "reached"],
  reached: ["visit", "reached"],
};

export const isStep = (value: unknown): value is Step => typeof value === "string" && Object.hasOwn(IMPLIES, value);

export type Counted = { day: string; done: string[] };

/** What is new today, and what to remember. `slug` is the shop; "" is the site's own front page. */
export function newSteps(seen: Counted | null, day: string, slug: string, step: Step): { steps: Step[]; next: Counted } {
  const done = seen?.day === day ? seen.done : [];
  const steps = IMPLIES[step].filter((s) => !done.includes(`${slug}:${s}`));
  return { steps, next: { day, done: [...done, ...steps.map((s) => `${slug}:${s}`)] } };
}

const KEY = "katalog:counted";
const lagosDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" });
let memory: Counted | null = null; // private mode, where nothing can be stored

function read(): Counted | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Counted | null;
    return value && typeof value.day === "string" && Array.isArray(value.done) ? value : memory;
  } catch {
    return memory;
  }
}

/** Never gets in the way: if it cannot count, the page carries on. */
export function count(slug: string, step: Step): void {
  try {
    const { steps, next } = newSteps(read(), lagosDay.format(new Date()), slug, step);
    if (steps.length === 0) return;
    memory = next;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // remembered in `memory` until the page is closed
    }
    // a beacon still arrives when the tap leaves for WhatsApp
    navigator.sendBeacon("/count", JSON.stringify({ slug, steps }));
  } catch {
    // a missed count is not worth an error
  }
}
