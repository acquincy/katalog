import { describe, expect, it } from "vitest";
import { newSteps } from "./count";
import { axisTop, changeOf, changeWords, kpisOf, percent, periodFrom, pointsOf, rateChange, type Count, type Metrics } from "./metrics";

const count = (now: number, before: number, comparable = true): Count => ({ total: now, now, before, comparable, series: [], previous: [] });

describe("how much a number moved", () => {
  it("stresses only what is bigger than luck", () => {
    expect(changeOf(count(13, 10))).toMatchObject({ sure: false });
    expect(changeOf(count(3, 1))).toEqual({ by: 2, sure: false });
    expect(changeOf(count(40, 20))).toEqual({ by: 1, sure: true });
    expect(changeOf(count(20, 40))).toEqual({ by: -0.5, sure: true });
  });
  it("has nothing to say without a period before", () => {
    expect(changeOf(count(500, 100, false))).toBeNull();
    expect(changeOf(count(5, 0))).toBeNull();
    expect(changeWords(null, "count")).toBe("–");
  });
  it("gives a rate its change in points", () => {
    const change = rateChange(count(300, 200), count(1000, 1000));
    expect(change).toMatchObject({ sure: true });
    expect(changeWords(change, "rate")).toBe("10pt");
    expect(rateChange(count(3, 2), count(9, 10))).toMatchObject({ sure: false });
    expect(rateChange(count(0, 0), count(20, 20))).toEqual({ by: 0, sure: false });
    expect(rateChange(count(1, 1), count(5, 0))).toBeNull();
  });
});

it("works out each rate from its own two counts", () => {
  const c = (total: number, series: number[]): Count => ({ total, now: total, before: 0, series, previous: series.map(() => 0), comparable: false });
  const counts = { visitors: c(50, [0, 50]), carts: c(10, [0, 10]), buyers: c(5, [0, 5]), sellers: c(1, [0, 1]), active: c(1, [1, 1]), listed: c(3, [3, 0]), matched: c(1, [0, 1]), shops: c(4, [4, 4]) } satisfies Metrics["counts"];
  const by = Object.fromEntries(kpisOf({ counts }).map((k) => [k.key, k]));
  expect([by.cart.value, by.conversion.value, by.match.value]).toEqual([0.2, 0.1, 0.25]);
  expect(by.conversion.series).toEqual([null, 0.1]); // no visitors: no rate, not 0%
  expect(by.visitors).toMatchObject({ value: 50, change: null, previous: null });
});

it("writes percentages short", () => {
  expect([null, 0, 0.042, 0.04, 0.384, 1].map(percent)).toEqual(["–", "0%", "4.2%", "4%", "38%", "100%"]);
});

it("tops the axis with a number that halves cleanly", () => {
  expect([[0], [2], [3], [11], [21], [57], [130], [1868]].map((v) => axisTop(v, "count"))).toEqual([2, 2, 4, 20, 30, 60, 200, 2000]);
  expect([[0.33], [0.9], [0.015]].map((v) => axisTop(v, "rate"))).toEqual([0.4, 1, 0.02]);
});

it("ends every period today, a point a day or a week", () => {
  const week = pointsOf("2026-12-26", 7);
  expect([week.length, week[0].from, week[6]]).toEqual([7, "2026-12-20", { from: "2026-12-26", to: "2026-12-26" }]);
  expect(pointsOf("2026-12-26", 7, 1)[6].to).toBe("2026-12-19");
  const long = pointsOf("2026-12-26", 84);
  expect([long.length, long[11]]).toEqual([12, { from: "2026-12-20", to: "2026-12-26" }]);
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
