import { describe, expect, it } from "vitest";
import { isSource, keepMark, markLink, sourceOf, withoutMark } from "./source";

const SHOP = "https://katalog.example/s/amaka-styles";
const CHROME = "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36";
const from = (over: Partial<Parameters<typeof sourceOf>[0]> = {}) => sourceOf({ href: SHOP, referrer: "", userAgent: CHROME, ...over });

describe("where a visitor came from", () => {
  it("reads the mark our share buttons add, for apps that say nothing", () => {
    expect(from({ href: markLink(SHOP, "wa") })).toBe("whatsapp");
    expect(from({ href: markLink(SHOP, "qr") })).toBe("qr");
    expect(from({ href: `${SHOP}?fbclid=abc&fb` })).toBe("facebook");
    expect(from({ href: `${SHOP}?x=1` })).toBe("unknown");
  });
  it("knows the browsers inside the apps", () => {
    expect(from({ userAgent: `${CHROME} Instagram 300.0 FB_IAB/x` })).toBe("instagram");
    expect(from({ userAgent: `${CHROME} musical_ly_2023 BytedanceWebview/d8a21c6` })).toBe("tiktok");
    expect(from({ userAgent: `${CHROME} [FB_IAB/FB4A;FBAV/450.0]` })).toBe("facebook");
  });
  it("trusts the app it was opened in over the mark it was shared with", () => {
    expect(from({ href: markLink(SHOP, "wa"), userAgent: `${CHROME} Instagram 300.0` })).toBe("instagram");
    expect(from({ href: markLink(SHOP, "wa"), referrer: "https://t.co/abc" })).toBe("x");
  });
  it("reads the site before, and is not fooled by a look-alike", () => {
    expect(from({ referrer: "https://l.facebook.com/" })).toBe("facebook");
    expect(from({ referrer: "https://web.whatsapp.com/" })).toBe("whatsapp");
    expect(from({ referrer: "android-app://com.whatsapp/" })).toBe("whatsapp");
    expect(from({ referrer: "https://www.google.com.ng/" })).toBe("search");
    expect(from({ referrer: "https://netflix.com/" })).toBe("website");
    expect(from({ referrer: "https://notfacebook.com/" })).toBe("website");
  });
  it("says unknown when nobody says, or they came from Katalog itself", () => {
    expect(from()).toBe("unknown");
    expect(from({ referrer: "https://katalog.example/about" })).toBe("unknown");
    expect(from({ referrer: "not an address" })).toBe("unknown");
  });
});

it("takes the mark off the address and leaves the rest", () => {
  expect(withoutMark(`${SHOP}?wa`)).toBe("/s/amaka-styles");
  expect(withoutMark(`${SHOP}?wa&a=1#top`)).toBe("/s/amaka-styles?a=1#top");
  expect(withoutMark(`${SHOP}?a=1`)).toBeNull();
});

it("keeps only the mark when an old username forwards", () => {
  expect(keepMark({ wa: "", a: "1" })).toBe("?wa");
  expect(keepMark({ x: "1", a: "" })).toBe("");
  expect(keepMark({})).toBe("");
});

it("only takes the sources it knows", () => {
  expect(["whatsapp", "qr", "", "toString", 3, null].filter(isSource)).toEqual(["whatsapp", "qr"]);
});
