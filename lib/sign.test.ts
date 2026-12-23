import { describe, expect, it } from "vitest";
import { ARCH, archPath, CREST, crestPath, signLetters, signPath } from "./sign";

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe("the signboard's shape", () => {
  it("has no broken numbers at any size", () => {
    for (const [w, h, r] of [[350, 184, 44], [640, 268, 56], [960, 276, 60], [744, 316, 72]])
      for (const inset of [0, r * ARCH.inset]) expect(signPath(w, h, r, inset)).not.toMatch(/NaN|Infinity|undefined/);
  });
  it("joins the arch to the board where the page's own lines end", () => {
    expect(numbers(archPath(true)).slice(0, 2)).toEqual([-149.35, 51]);
    expect(numbers(archPath(false)).slice(0, 2)).toEqual([-149.35, 36]);
    expect(Math.abs(ARCH.reach * 100 - 149.35)).toBeLessThan(0.05);
  });
  it("does the same for the arch that holds a shop's picture", () => {
    for (const line of [true, false]) {
      const [across, down] = numbers(crestPath(line));
      expect(Math.abs(across + CREST.reach * 100)).toBeLessThan(0.1);
      expect(down).toBeCloseTo((CREST.rise - 1 + (line ? CREST.inset : 0)) * 100, 1);
    }
  });
  it("keeps the line inside the board", () => {
    const [left] = numbers(signPath(640, 268, 56, 8));
    expect(left).toBeGreaterThan(8);
  });
});

describe("fitting a name on the board", () => {
  it("keeps a short name on one line", () => expect(signLetters("Amaka Styles")).toBe(12));
  it("splits a longer one", () => expect(signLetters("Mama Put Lekki Phase One")).toBe(14));
  it("never lets a very short name grow huge", () => expect(signLetters("KD")).toBe(6));
  it("breaks one endless word", () => expect(signLetters("A".repeat(40))).toBe(20));
  it("fits every name inside its own length", () => {
    for (const name of ["Chukwuemeka & Sons Luxury Fabrics Ltd", "Wigs by Tola", "The Beautiful Things Store Abuja"])
      expect(signLetters(name)).toBeLessThanOrEqual(name.length);
  });
});
