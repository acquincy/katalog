import type { Scene } from "three";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { keyAt, OPENED, ROUND } from "@/lib/shop-key";
import { cuts, solid } from "@/lib/solids";

/*
 * Runs the sign-in screens' 3D key into its lock and round, without a screen, and checks
 * that it never cuts into the shop, the plate or the sign on the way.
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
    dispose() {}
  },
}));

const pen: unknown = new Proxy({}, { get: () => () => undefined, set: () => true });

beforeAll(() => {
  vi.stubGlobal("window", { devicePixelRatio: 1 });
  vi.stubGlobal("getComputedStyle", () => ({ getPropertyValue: () => "" }));
  vi.stubGlobal("Path2D", class {});
  vi.stubGlobal("document", {
    documentElement: {},
    fonts: { load: async () => [] },
    createElement: () => ({ getContext: () => pen }),
  });
});
afterAll(() => vi.unstubAllGlobals());

/** In the order the scene adds them. */
const NAMES = ["base", "wall", "back", "door", "plate", "roof", "sign", "key"];

async function open() {
  const { createKeyScene } = await import("@/components/auth/key-scene");
  const made = await createKeyScene({} as HTMLCanvasElement);
  made.resize(600);
  const clashes = new Set<string>();
  /** what the key or the sign cuts into right now */
  const look = (when: string) => {
    const scene = seen.scene as Scene;
    scene.updateMatrixWorld(true);
    const pieces = scene.children[0].children;
    expect(pieces.length).toBe(NAMES.length);
    const solids = pieces.map((piece, i) => solid(NAMES[i], piece)).filter((s) => s !== null);
    const key = solids[NAMES.indexOf("key")];
    for (const other of solids) {
      if (other !== key && cuts(key, other)) clashes.add(`key and ${other.name} ${when}`);
    }
  };
  return { made, clashes, look };
}

it("unlocks the shop and locks it again, round after round, without a jump", () => {
  expect(keyAt(0)).toBe(0);
  expect(keyAt(OPENED)).toBe(2);
  expect(keyAt(ROUND * 3 + OPENED)).toBeCloseTo(2);
  for (let t = 0; t < ROUND * 2; t += 0.02) expect(Math.abs(keyAt(t + 0.02) - keyAt(t))).toBeLessThan(0.02);
});

it("takes the key into the lock and round without cutting through anything", async () => {
  const { made, clashes, look } = await open();
  for (let step = 0; step <= 100; step++) {
    const p = step / 50;
    // a different moment each time, so the floating is caught at every point of its swing;
    // past 0.55 the key is lined up and no longer floats, so one moment is as good as another
    for (const moment of p < 0.6 ? [0.37, 1.9, 4.3] : [0.37]) {
      made.render(p, step * 0.37 + moment, 0, { x: 0, y: 0 });
      look(`at ${p.toFixed(2)}`);
    }
  }
  expect([...clashes]).toEqual([]);
}, 60_000);

it("twirls the waiting key when it is tapped, clear of the shop", async () => {
  const { made, clashes, look } = await open();
  made.render(0, 0, 0, { x: 0, y: 0 });
  (seen.scene as Scene).updateMatrixWorld(true);
  let tapped = false;
  for (let x = 0; x < 300 && !tapped; x += 10) tapped = made.poke(x, 360);
  expect(tapped).toBe(true);
  const key = (seen.scene as Scene).children[0].children[NAMES.indexOf("key")].children[0];
  let most = 0;
  for (let step = 1; step <= 40; step++) {
    made.render(0, step / 30, 1 / 30, { x: 0, y: 0 });
    most = Math.max(most, key.rotation.x);
    look(`at frame ${step}`);
  }
  expect(most).toBeGreaterThan(3);
  expect(key.rotation.x).toBe(0);
  expect([...clashes]).toEqual([]);
}, 60_000);
