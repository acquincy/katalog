import { describe, expect, it } from "vitest";
import { formatMoneyTyping, formatNaira, formatNairaCompact, koboToInput, parseNairaToKobo } from "./money";

describe("money is integer kobo", () => {
  it("parses the canonical order: ₦35,000 = 3500000 kobo", () => {
    expect(parseNairaToKobo("35,000")).toBe(3_500_000);
    expect(parseNairaToKobo("₦35,000")).toBe(3_500_000);
    expect(parseNairaToKobo("35000")).toBe(3_500_000);
    expect(parseNairaToKobo(" 35 000 ")).toBe(3_500_000);
  });

  it("parses kobo without floats", () => {
    expect(parseNairaToKobo("0.1")).toBe(10);
    expect(parseNairaToKobo("0.29")).toBe(29);
    expect(parseNairaToKobo("1,234.5")).toBe(123_450);
    // 4.35 * 100 is 434.99999999999994 in floating point
    expect(parseNairaToKobo("4.35")).toBe(435);
  });

  it("rejects anything that is not a clean amount", () => {
    for (const bad of ["", "abc", "35k", "-5", "1.234", "1e5", "12.", "."]) {
      expect(parseNairaToKobo(bad)).toBeNull();
    }
  });

  it("formats for people", () => {
    expect(formatNaira(3_500_000)).toBe("₦35,000");
    expect(formatNaira(3_500_050)).toBe("₦35,000.50");
    expect(formatNaira(5)).toBe("₦0.05");
    expect(formatNaira(0)).toBe("₦0");
    expect(formatNaira(123_456_789_00)).toBe("₦123,456,789");
  });

  it("round-trips through the price box", () => {
    for (const amount of [1, 99, 100, 3_500_000, 3_500_050, 85_000_000]) {
      expect(parseNairaToKobo(koboToInput(amount))).toBe(amount);
    }
  });

  it("adds commas as the seller types", () => {
    expect(formatMoneyTyping("35000")).toBe("35,000");
    expect(formatMoneyTyping("35,0000")).toBe("350,000");
    expect(formatMoneyTyping("0035")).toBe("35");
    expect(formatMoneyTyping("12.5")).toBe("12.5");
    expect(formatMoneyTyping("12.567")).toBe("12.56");
    expect(formatMoneyTyping("abc")).toBe("");
  });

  it("shortens big totals for tight spots, rounding down", () => {
    expect(formatNairaCompact(0)).toBe("₦0");
    expect(formatNairaCompact(7_000_000)).toBe("₦70,000");
    expect(formatNairaCompact(9_999_999)).toBe("₦99,999");
    expect(formatNairaCompact(12_540_000)).toBe("₦125k");
    expect(formatNairaCompact(99_999_900)).toBe("₦999k");
    expect(formatNairaCompact(100_000_000)).toBe("₦1m");
    expect(formatNairaCompact(125_000_000)).toBe("₦1.2m");
    expect(formatNairaCompact(1_990_000_000)).toBe("₦19.9m");
    expect(formatNairaCompact(250_000_000_000)).toBe("₦2.5bn");
  });
});
