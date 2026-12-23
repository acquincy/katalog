import { describe, expect, it } from "vitest";
import { formatPhone, localPhone, normalisePhone, whatsappLink } from "./phone";

describe("phones are E.164 without the plus", () => {
  it("normalises the ways Nigerians type a number", () => {
    for (const typed of ["08030000001", "0803 000 0001", "+234 803 000 0001", "2348030000001", "8030000001", "+234 0803 000 0001"]) {
      expect(normalisePhone(typed)).toBe("2348030000001");
    }
  });

  it("keeps other countries when the plus is given", () => {
    expect(normalisePhone("+44 7700 900123")).toBe("447700900123");
  });

  it("rejects what cannot be a phone", () => {
    for (const bad of ["", "12345", "0803000000", "080300000012", "hello", "+12", "+08030000001"]) {
      expect(normalisePhone(bad)).toBeNull();
    }
  });

  it("formats and links", () => {
    expect(formatPhone("2348031234567")).toBe("+234 803 123 4567");
    expect(localPhone("2348030000001")).toBe("0803 000 0001");
    expect(localPhone("447700900123")).toBe("+447700900123");
    expect(whatsappLink("2348030000001")).toBe("https://wa.me/2348030000001");
    expect(whatsappLink("2348030000001", "Hi there")).toBe("https://wa.me/2348030000001?text=Hi%20there");
  });
});
