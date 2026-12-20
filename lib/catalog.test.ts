import { describe, expect, it } from "vitest";
import { freeSlug } from "./catalog";

describe("freeSlug", () => {
  it("keeps the name's link when nobody has it", () => {
    expect(freeSlug("amaka-styles", ["tunde-shoes"])).toBe("amaka-styles");
  });
  it("adds the first free number when it is taken", () => {
    expect(freeSlug("amaka-styles", ["amaka-styles"])).toBe("amaka-styles-2");
    expect(freeSlug("amaka-styles", ["amaka-styles", "amaka-styles-2"])).toBe("amaka-styles-3");
  });
});
