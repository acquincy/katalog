import { describe, expect, it } from "vitest";
import { createPace, sharpness } from "./scrolling";

const feed = (pace: ReturnType<typeof createPace>, ms: number, frames: number) => {
  let level: number | null = null;
  for (let i = 0; i < frames; i++) level = pace.frame(ms) ?? level;
  return level;
};

describe("drawing at a pace the device can keep", () => {
  it("leaves a quick device alone", () => {
    expect(feed(createPace(), 16.7, 200)).toBeNull();
  });
  it("softens the drawing when frames run long, and stops once they are quick", () => {
    const pace = createPace();
    const first = feed(pace, 40, 16);
    expect(first).toBeLessThan(1);
    expect(feed(pace, 17, 100)).toBeNull();
  });
  it("goes back to sharp when drawing less does not help", () => {
    const pace = createPace();
    feed(pace, 33, 16);
    expect(feed(pace, 33, 200)).toBe(1);
  });
  it("never draws more pixels than allowed, nor fewer than the page has", () => {
    expect(sharpness(390, 720, 900_000)).toBe(1);
    expect(sharpness(4000, 4000, 900_000)).toBe(1);
  });
});
