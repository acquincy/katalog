import { describe, expect, it } from "vitest";
import { SCREEN_FIT } from "./screen-fit";

/** Just enough of a browser: a screen whose size, scroll and text size the test sets. */
function open({ svh = 600, lvh = 600, zoom = 1, agent = "Safari" } = {}) {
  const screen = { svh, lvh, typing: false };
  const vars: Record<string, string> = {};
  const attributes: Record<string, string> = {};
  const listeners: (() => void)[] = [];
  const window = { innerWidth: 390, scrollY: 0, addEventListener: (_: string, run: () => void) => listeners.push(run) };
  const document = {
    documentElement: {
      style: { setProperty: (name: string, value: string) => (vars[name] = value) },
      setAttribute: (name: string, value: string) => (attributes[name] = value),
      appendChild() {},
      removeChild() {},
    },
    createElement: () => ({
      style: { cssText: "" },
      textContent: "",
      get offsetHeight() {
        const css = this.style.cssText;
        return css.includes("100svh") ? screen.svh : css.includes("100lvh") ? screen.lvh : 100 * zoom;
      },
    }),
    get activeElement() {
      return { tagName: screen.typing ? "INPUT" : "BODY" };
    },
  };
  new Function("window", "document", "navigator", SCREEN_FIT)(window, document, { userAgent: agent });
  return { vars, attributes, window, resize: (next: Partial<typeof screen>) => (Object.assign(screen, next), listeners.forEach((run) => run())) };
}

describe("screen fit", () => {
  it("reads the heights the layout is built from", () => {
    expect(open({ svh: 600, lvh: 680 }).vars).toEqual({ "--sh": "600px", "--lh": "680px" });
  });

  it("keeps them while the page is scrolled, when an app's bar comes and goes", () => {
    const page = open();
    page.window.scrollY = 900;
    page.resize({ svh: 420, lvh: 420 });
    expect(page.vars["--sh"]).toBe("600px");
  });

  it("follows the screen at the top of the page, and when the phone is turned", () => {
    const page = open();
    page.resize({ svh: 520, lvh: 520 });
    expect(page.vars["--sh"]).toBe("520px");
    page.window.scrollY = 900;
    page.window.innerWidth = 800;
    page.resize({ svh: 340, lvh: 340 });
    expect(page.vars["--sh"]).toBe("340px");
  });

  it("does not shrink for the keyboard", () => {
    const page = open();
    page.resize({ svh: 300, lvh: 300, typing: true });
    expect(page.vars["--sh"]).toBe("600px");
  });

  it("waits while the app is still sliding the page open", () => {
    const page = open({ svh: 0 });
    expect(page.vars["--sh"]).toBeUndefined();
    page.resize({ svh: 600, lvh: 600 });
    expect(page.vars["--sh"]).toBe("600px");
  });

  it("measures enlarged text, up to double", () => {
    expect(open().vars["--tz"]).toBeUndefined();
    expect(open({ zoom: 1.3 }).vars["--tz"]).toBe("1.3");
    expect(open({ zoom: 3 }).vars["--tz"]).toBe("2");
  });

  it("knows X's browser", () => {
    expect(open().attributes).toEqual({});
    expect(open({ agent: "Mozilla/5.0 (iPhone) Mobile/15E148 Twitter for iPhone/11.50" }).attributes).toEqual({ "data-app": "x" });
  });
});
