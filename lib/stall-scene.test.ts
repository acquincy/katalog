import { type Mesh, type Scene, type ShaderMaterial, Vector3 } from "three";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { StallScene } from "@/components/landing/stall-scene";
import { cuts, solid } from "@/lib/solids";

/*
 * Runs the landing page's 3D stall from top to bottom of the scroll, without a screen,
 * and checks that no moving piece ever cuts into another one.
 */

const seen = vi.hoisted(() => ({ scene: null as unknown }));

vi.mock("three", async (original) => ({
  ...(await original<typeof import("three")>()),
  WebGLRenderer: class {
    render(scene: unknown) {
      seen.scene = scene;
    }
    setClearColor() {}
    setPixelRatio() {}
    setSize() {}
    clear() {}
    dispose() {}
  },
}));

const pen: unknown = new Proxy({}, { get: () => () => undefined, set: () => true });

beforeAll(() => {
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal(
    "Image",
    class {
      onload = () => {};
      set src(_: string) {
        queueMicrotask(() => this.onload());
      }
    },
  );
  vi.stubGlobal("document", {
    documentElement: {},
    fonts: { load: async () => [] },
    createElement: () => ({ getContext: () => pen }),
  });
});
afterAll(() => vi.unstubAllGlobals());

/** In the order the scene adds them. */
const NAMES = [
  "base", "phone", "roof", "sign", "shelf", "counter", "plate",
  "shirt", "handbag", "gold-heels", "perfume", "watch", "headwrap", "fabric", "shorts",
  "whatsapp", "instagram", "tiktok", "facebook", "telegram", "x",
  "string", "order", "reply",
];
/** The shop front itself: built together, and meant to touch. */
const FRONT = new Set(["base", "phone", "roof", "shelf", "counter", "plate"]);
const COINS = new Set(["whatsapp", "instagram", "tiktok", "facebook", "telegram", "x"]);

/** True for the pairs that belong together: the shop front, and the link through the coins. */
const together = (a: string, b: string) =>
  (FRONT.has(a) && FRONT.has(b)) || (COINS.has(a) && b === "string") || (COINS.has(b) && a === "string");

const hit = new Vector3();
const STEPS = 120;

it.each([
  ["a phone", 390, 720],
  ["a wide screen", 1280, 740],
])("keeps every piece of the 3D stall clear of the others on %s", async (_, width, height) => {
  const { createStallScene } = await import("@/components/landing/stall-scene");
  const stall: StallScene = await createStallScene({} as HTMLCanvasElement);
  stall.resize(width, height);
  const clashes = new Set<string>();

  for (let step = 0; step <= STEPS; step++) {
    const p = (step / STEPS) * 4;
    // a different moment each time, so the floating is caught at every point of its swing
    stall.render(p, step * 0.37, 0, { x: 0, y: 0 });
    const scene = seen.scene as Scene;
    scene.updateMatrixWorld(true);
    const pieces = scene.children[0].children;
    expect(pieces.length).toBe(NAMES.length);
    const solids = pieces.map((piece, i) => solid(NAMES[i], piece)).filter((s) => s !== null);

    solids.forEach((a, i) => {
      for (const b of solids.slice(i + 1)) {
        if (!together(a.name, b.name) && cuts(a, b)) clashes.add(`${a.name} and ${b.name} at ${p.toFixed(2)}`);
      }
    });

    // where the story rests, a coin can be flicked into a spin: it needs a ball of room
    if (step % (STEPS / 4) !== 0) continue;
    for (const coin of solids.filter((s) => COINS.has(s.name))) {
      const middle = pieces[NAMES.indexOf(coin.name)].getWorldPosition(new Vector3());
      const radius = Math.max(...coin.faces.map((f) => f.t.a.distanceTo(middle)));
      for (const other of solids) {
        if (other === coin || other.name === "string") continue;
        const gap = Math.min(...other.faces.map((f) => f.t.closestPointToPoint(middle, hit).distanceTo(middle)));
        if (gap < radius) clashes.add(`${coin.name}, spinning, and ${other.name} at ${p}`);
      }
    }
  }

  expect([...clashes]).toEqual([]);
}, 60_000);

it.each([
  ["a phone", 390, 720],
  ["a wide screen", 1280, 740],
])("keeps the roof and its sign clear of the coins while it bounces from a tap on %s", async (_, width, height) => {
  const { createStallScene } = await import("@/components/landing/stall-scene");
  const stall: StallScene = await createStallScene({} as HTMLCanvasElement);
  stall.resize(width, height);
  stall.render(2, 0, 0, { x: 0, y: 0 });
  const scene = seen.scene as Scene;
  scene.updateMatrixWorld(true);
  const pieces = scene.children[0].children;
  const roof = pieces[NAMES.indexOf("roof")];
  const tall = roof.scale.y;

  // down the middle of the stall, where no coin hangs, until the roof is under the finger
  const middle = width < 900 ? width / 2 : width * 0.715;
  let tapped = false;
  for (let y = 0; y < height && !tapped; y += 6) tapped = stall.poke(middle, y);
  expect(tapped).toBe(true);

  const clashes = new Set<string>();
  let most = 0;
  for (let step = 1; step <= 40; step++) {
    stall.render(2, step / 30, 1 / 30, { x: 0, y: 0 });
    scene.updateMatrixWorld(true);
    most = Math.max(most, Math.abs(roof.scale.y - tall));
    const solids = pieces.map((piece, i) => solid(NAMES[i], piece)).filter((s) => s !== null);
    for (const a of solids.filter((s) => s.name === "roof" || s.name === "sign")) {
      for (const b of solids) {
        if (a === b || together(a.name, b.name)) continue;
        if (cuts(a, b)) clashes.add(`${a.name} and ${b.name}`);
      }
    }
  }
  expect(most).toBeGreaterThan(0.05);
  expect([...clashes]).toEqual([]);
}, 60_000);

it("runs the link through the apps one at a time, lighting each, and leaves nothing behind", async () => {
  const { createStallScene } = await import("@/components/landing/stall-scene");
  const stall: StallScene = await createStallScene({} as HTMLCanvasElement);
  stall.resize(390, 720);
  const lit = (name: string) => {
    const coin = (seen.scene as Scene).children[0].children[NAMES.indexOf(name)];
    return ((coin.children[0] as Mesh).material as ShaderMaterial).uniforms.uLit.value as number;
  };
  const link = () => (seen.scene as Scene).children[0].children[NAMES.indexOf("string")];
  const whole = 240 * 7 * 6;

  const order: string[] = [];
  let gone = 0;
  for (let time = 0; time < 5.5; time += 0.05) {
    stall.render(3, time, 0.05, { x: 0, y: 0 });
    for (const name of COINS) if (lit(name) > 0.95 && !order.includes(name)) order.push(name);
    // it never reaches from the first app to the last
    if (link().visible) expect((link().children[0] as Mesh).geometry.drawRange.count).toBeLessThan(whole * 0.32);
    else gone++;
  }
  expect(order).toEqual(["facebook", "whatsapp", "telegram", "x", "instagram", "tiktok"]);
  expect(gone).toBeGreaterThan(15);

  // away from that stop there is no link and every light is out
  stall.render(2, 6, 0.05, { x: 0, y: 0 });
  expect(link().visible).toBe(false);
  for (const name of COINS) expect(lit(name)).toBe(0);
});
