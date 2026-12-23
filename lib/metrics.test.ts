import { describe, expect, it } from "vitest";
import { newSteps } from "./count";
import { bars, biggestDrop, periodFrom, trendOf, trendWords, verdictOf, type Pulse } from "./metrics";

const pulse = (now: number, before: number, comparable = true): Pulse => ({ now, before, today: 0, comparable });

describe("whether a number moved", () => {
  it("does not call chance a trend", () => {
    expect(trendOf(pulse(13, 10))).toBe("flat");
    expect(trendOf(pulse(3, 1))).toBe("early");
    expect(trendOf(pulse(40, 20))).toBe("up");
    expect(trendOf(pulse(20, 40))).toBe("down");
    expect(trendOf(pulse(0, 12))).toBe("down");
  });
  it("does not compare with a time before it was counting", () => {
    expect(trendOf(pulse(500, 0, false))).toBe("early");
    expect(trendWords(pulse(500, 0, false))).toBe("Too early to compare");
  });
  it("says it in words", () => {
    expect(trendWords(pulse(30, 15))).toBe("Up 100% (was 15)");
    expect(trendWords(pulse(1000, 2000))).toBe("Down 50% (was 2,000)");
    expect(trendWords(pulse(20, 0))).toBe("Up (was 0)");
  });
});

it("gives one verdict, and why", () => {
  const of = (...p: Pulse[]) => verdictOf(p.map((pulse, i) => ({ label: `n${i}`, pulse })));
  expect(of(pulse(40, 20), pulse(10, 10))).toEqual({ state: "Growing", up: ["n0"], down: [] });
  expect(of(pulse(40, 20), pulse(20, 40))).toEqual({ state: "Mixed", up: ["n0"], down: ["n1"] });
  expect(of(pulse(20, 40), pulse(1, 0)).state).toBe("Slipping");
  expect(of(pulse(10, 10)).state).toBe("Steady");
  expect(of(pulse(2, 1), pulse(0, 0)).state).toBe("Too early to tell");
});

it("finds where most people stop, only with enough people to say", () => {
  const steps = (...counts: number[]) => counts.map((count) => ({ label: "", count }));
  expect(biggestDrop(steps(100, 80, 20, 15))).toBe(2);
  expect(biggestDrop(steps(9, 1))).toBeNull();
  expect(biggestDrop(steps(20, 20, 25))).toBeNull();
});

it("draws a bar a day, and a bar a week for the long period, losing nothing", () => {
  const week = bars({ "2026-12-22": 4, "2026-12-16": 1, "2026-12-15": 9 }, "2026-12-22", 7);
  expect(week.map((b) => b.count)).toEqual([1, 0, 0, 0, 0, 0, 4]);
  expect(week[6]).toMatchObject({ from: "2026-12-22", to: "2026-12-22" });
  const long = bars({ "2026-12-22": 4, "2026-12-16": 1, "2026-12-15": 9 }, "2026-12-22", 84);
  expect(long).toHaveLength(12);
  expect(long[11]).toEqual({ from: "2026-12-16", to: "2026-12-22", count: 5 });
  expect(long[10].count).toBe(9);
});

it("only takes the periods it offers", () => {
  expect([periodFrom("28"), periodFrom("9999"), periodFrom(undefined)]).toEqual([28, 7, 7]);
});

describe("counting once a day in each browser", () => {
  const D = "2026-12-23";
  it("counts a step once, with the ones it means", () => {
    const first = newSteps(null, D, "amaka-styles", "cart");
    expect(first.steps).toEqual(["visit", "product", "cart"]);
    const second = newSteps(first.next, D, "amaka-styles", "buy");
    expect(second.steps).toEqual(["buy", "reached"]);
    expect(newSteps(second.next, D, "amaka-styles", "reached").steps).toEqual([]);
  });
  it("credits a buyer to the app that brought them, until tomorrow", () => {
    const visit = newSteps(null, D, "amaka-styles", "visit", "whatsapp");
    expect(newSteps(visit.next, D, "amaka-styles", "buy", "unknown").source).toBe("whatsapp");
    expect(newSteps(visit.next, D, "other", "visit", "tiktok").source).toBe("tiktok");
    expect(newSteps(visit.next, "2026-12-24", "amaka-styles", "visit", "qr").source).toBe("qr");
    // a browser that counted before sources were kept
    expect(newSteps({ day: D, done: ["amaka-styles:visit"] }, D, "amaka-styles", "reached", "x")).toMatchObject({ steps: ["reached"], source: "x" });
  });
  it("starts again tomorrow and in another shop", () => {
    const { next } = newSteps(null, D, "amaka-styles", "visit");
    expect(newSteps(next, D, "other", "visit").steps).toEqual(["visit"]);
    expect(newSteps(next, "2026-12-24", "amaka-styles", "visit")).toMatchObject({ steps: ["visit"], next: { day: "2026-12-24", done: ["amaka-styles:visit"] } });
  });
});
