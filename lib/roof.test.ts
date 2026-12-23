import { describe, expect, it } from "vitest";
import { AT_REST, createBounce, roofShapes } from "./roof";

const run = (roof: ReturnType<typeof createBounce>, seconds: number, each = () => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    roof.step(1 / 60);
    each();
  }
};

describe("the shop roof", () => {
  it("dips where it is pressed, and less further along", () => {
    const roof = createBounce();
    roof.press(180);
    run(roof, 0.6);
    const { front } = roof.bend;
    expect(front[4]).toBeGreaterThan(5);
    expect(front[0]).toBeLessThan(front[4] / 3);
  });

  it("bounces up past its place when let go, then comes to rest exactly as it was", () => {
    const roof = createBounce();
    roof.press(180);
    run(roof, 0.6);
    roof.release();
    let highest = 0;
    run(roof, 1, () => (highest = Math.min(highest, roof.bend.front[4])));
    expect(highest).toBeLessThan(-2);
    run(roof, 6);
    expect(roof.awake).toBe(false);
    expect(roofShapes(roof.bend)).toEqual(roofShapes(AT_REST));
  });

  it("stays in one piece however often it is knocked", () => {
    const roof = createBounce();
    for (let i = 0; i < 60; i++) {
      roof.knock(95, (i * 47) % 360);
      run(roof, 0.05);
    }
    for (const y of roof.bend.front) expect(Math.abs(y)).toBeLessThan(28);
    expect(roofShapes(roof.bend).every(({ d }) => !/NaN|Infinity/.test(d))).toBe(true);
  });
});
