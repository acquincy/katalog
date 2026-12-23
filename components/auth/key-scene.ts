import {
  type BufferGeometry,
  ColorManagement,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  PerspectiveCamera,
  Raycaster,
  Scene,
  type ShaderMaterial,
  Shape,
  type Texture,
  Vector2,
  WebGLRenderer,
} from "three";
import { sharpness } from "@/lib/scrolling";
import {
  awning,
  circleShape,
  createToon,
  DEEP,
  drawK,
  drawn,
  INK,
  LAVENDER,
  LILAC,
  mix,
  NIGHT,
  roundedShape,
  slab,
  smooth,
  span,
  WHITE,
} from "@/lib/toon";

/**
 * The sign-in screens' 3D picture: the shop is a lock, and the vendor holds the key.
 * One number, `p`, runs it:
 *
 *   0 the key waits in front of the shop · 1 it is in the keyhole · 2 it has turned,
 *   and the sign on the roof flips from Closed to Open
 *
 * The keyhole is a real hole with room behind it for the key's teeth to turn in, so
 * nothing cuts through anything: lib/key-scene.test.ts checks.
 * Drawn like the landing page's stall (lib/toon.ts). GATE: IDEA-WP-22-13
 */

const CAMERA_Y = 3.4;
const CAMERA_Z = 17;
/** The square the picture fills, in the scene's own units, and what sits in its middle. */
const FRAME = 7.7;
const MIDDLE_X = -0.92;
const MIDDLE_Y = 0.24;

/** The front of the lock plate, the height of the keyhole, and how thick the plate is. */
const PLATE = 1.02;
const HOLE_Y = -0.62;
const PLATE_DEPTH = 0.16;
/** From the middle of the key's handle to its teeth, and to its tip. */
const TEETH = 1.72;
const TIP = 2.62;
/** Where the middle of the handle is while the key waits, and once it is in. */
const WAITING = PLATE + TIP + 0.42;
const HOME = PLATE - PLATE_DEPTH + TEETH - 0.08;

const MOST_PIXELS = 1_600_000;

export type KeyScene = {
  /** the picture is square: one side, in page pixels */
  resize(side: number): void;
  /** draws more softly, down from 1, for a device that cannot keep up */
  soften(level: number): void;
  /** `p` is where the key is, 0 to 2; pointer runs -1 to 1 across the window */
  render(p: number, time: number, dt: number, pointer: { x: number; y: number }): void;
  /** twirls the key or bounces the roof under this point (in picture pixels); true if there was one */
  poke(x: number, y: number): boolean;
  dispose(): void;
};

export async function createKeyScene(canvas: HTMLCanvasElement): Promise<KeyScene> {
  // Colours go straight to the screen as written, so they match the page's own.
  ColorManagement.enabled = false;
  const title = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif";
  await document.fonts.load(`800 40px ${title}`).catch(() => []);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const camera = new PerspectiveCamera((Math.atan(FRAME / 2 / CAMERA_Z) * 360) / Math.PI, 1, 1, 60);
  camera.position.set(MIDDLE_X, CAMERA_Y, CAMERA_Z);
  camera.lookAt(MIDDLE_X, MIDDLE_Y, 0);
  camera.updateMatrixWorld();

  const toon = createToon();
  const { outline, paint, piece } = toon;

  /* the ground it stands on */
  const base = piece(slab(circleShape(2.5), 0.3, 40), paint({ front: LAVENDER, side: DEEP }));
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -2.45, 0.1);
  root.add(base);

  /* the shop: a wall and a door, with one round pit through both for the lock */
  const pit = (shape: Shape, y: number) => {
    shape.holes.push(new Shape().absarc(0, HOLE_Y - y, 0.66, 0, Math.PI * 2, true) as Shape);
    return shape;
  };
  const wallY = -0.7;
  const wall = piece(slab(pit(roundedShape(3.3, 3.2, 0.12), wallY), 1.3, 20), paint({ front: WHITE, side: LAVENDER }));
  wall.position.set(0, wallY, 0.05);
  root.add(wall);

  const back = piece(slab(roundedShape(3.3, 3.2, 0.12), 0.1, 6), paint({ front: NIGHT, side: LAVENDER }));
  back.position.set(0, wallY, -0.65);
  root.add(back);

  const doorY = -0.88;
  const door = piece(slab(pit(roundedShape(2.1, 2.78, 0.3), doorY), 0.16, 20), paint({ front: DEEP, side: NIGHT }));
  door.position.set(0, doorY, 0.78);
  root.add(door);

  /* the lock plate, with a proper keyhole: round at the top, a slot below for the teeth */
  const keyhole = new Shape();
  const slot = 0.16;
  const mouth = 0.3;
  const corner = Math.asin(slot / mouth);
  keyhole.absarc(0, 0, mouth, -Math.PI / 2 + corner, Math.PI * 1.5 - corner, false);
  keyhole.lineTo(-slot, -0.62);
  keyhole.lineTo(slot, -0.62);
  keyhole.closePath();
  const plateShape = circleShape(0.86);
  plateShape.holes.push(keyhole);
  const plate = piece(slab(plateShape, PLATE_DEPTH, 28), paint({ front: LAVENDER, side: LILAC }));
  plate.position.set(0, HOLE_Y, PLATE - PLATE_DEPTH / 2);
  root.add(plate);

  /* the roof */
  const { roof, hems } = awning(toon, 3.9, 7);
  roof.position.set(0, 0.98, -0.18);
  root.add(roof);

  /* the sign on the roof, a small one of the shop signboards: Closed on one side, Open on the other */
  const board = new Shape();
  board.moveTo(-1.12, -0.36);
  board.lineTo(1.12, -0.36);
  board.lineTo(1.12, 0.3);
  board.lineTo(0.56, 0.3);
  board.absarc(0, 0.3, 0.56, 0, Math.PI, false);
  board.lineTo(-1.12, 0.3);
  board.closePath();
  const boardFace = (word: string, lit: boolean) =>
    drawn(560, 305, (pen) => {
      // the face is 2.24 by 1.22 units: 250 pixels to each
      pen.fillStyle = lit ? LAVENDER : INK;
      pen.fillRect(0, 0, 560, 305);
      drawK(pen, 280, 88, 104, lit ? INK : WHITE);
      pen.fillStyle = lit ? INK : WHITE;
      pen.font = `800 82px ${title}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(word, 280, 222);
    });
  const sign = new Group();
  const boardSlab = slab(board, 0.09, 20);
  const closed = piece(boardSlab, paint({ front: INK, side: LAVENDER, map: boardFace("Closed", false) }));
  closed.position.z = 0.045;
  const open = piece(boardSlab, paint({ front: LAVENDER, side: LAVENDER, map: boardFace("Open", true) }));
  open.position.z = -0.045;
  open.rotation.y = Math.PI;
  // the post it turns on, standing on the roof's top edge
  const post = piece(slab(circleShape(0.09), 0.2, 12), paint({ front: WHITE, side: WHITE }));
  post.rotation.x = Math.PI / 2;
  post.position.y = -0.46;
  sign.add(closed, open, post);
  root.add(sign);

  /* the key, lying along x with its teeth down: a coin of a handle, a round stem, two teeth */
  const key = new Group();
  const handle = piece(
    slab(circleShape(0.92), 0.34, 36),
    paint({
      front: LAVENDER,
      side: DEEP,
      both: true,
      map: drawn(384, 384, (pen) => {
        pen.fillStyle = LAVENDER;
        pen.fillRect(0, 0, 384, 384);
        pen.strokeStyle = "#a78ffb";
        pen.lineWidth = 10;
        pen.beginPath();
        pen.arc(192, 192, 164, 0, Math.PI * 2);
        pen.stroke();
        drawK(pen, 192, 192, 236, INK);
      }),
    }),
  );
  const metal = paint({ front: WHITE, side: WHITE });
  const collar = piece(slab(circleShape(0.31), 0.2, 20), paint({ front: LAVENDER, side: LAVENDER }));
  collar.rotation.y = Math.PI / 2;
  collar.position.x = 1.03;
  const stem = piece(slab(circleShape(0.18), TIP - 0.95, 16), metal);
  stem.rotation.y = Math.PI / 2;
  stem.position.x = (TIP + 0.95) / 2;
  key.add(handle, collar, stem);
  for (const [x, long] of [[TEETH + 0.15, 0.52], [TIP - 0.17, 0.4]]) {
    const tooth = piece(slab(roundedShape(0.3, long, 0.04), 0.2, 3), metal);
    tooth.position.set(x, -long / 2 - 0.02, 0);
    key.add(tooth);
  }
  const holder = new Group();
  holder.add(key);
  root.add(holder);

  /* ---------- moving it all ---------- */

  let side = 1;
  let level = 1;
  const lean = { x: 0, y: 0 };
  const bounce = { by: 0, speed: 0 };
  /** a full twirl of the waiting key, from 1 down to 0 */
  let twirl = 0;
  let opened = 0;
  const ray = new Raycaster();

  function sharpen() {
    renderer.setPixelRatio(Math.max(0.9, sharpness(side, side, MOST_PIXELS) * level));
    renderer.setSize(side, side, false);
  }

  function resize(next: number) {
    side = Math.max(1, next);
    sharpen();
    (outline.uniforms.uScreen.value as Vector2).set(side, side);
    outline.uniforms.uWidth.value = side < 400 ? 1.4 : 2.1;
  }

  function render(p: number, time: number, dt: number, pointer: { x: number; y: number }) {
    lean.x += (pointer.x - lean.x) * (1 - Math.exp(-dt * 4));
    lean.y += (pointer.y - lean.y) * (1 - Math.exp(-dt * 4));
    root.rotation.y = -0.86 + Math.sin(time * 0.45) * 0.05 + lean.x * 0.12;
    root.rotation.x = lean.y * 0.05;
    root.position.y = Math.sin(time * 0.8) * 0.03;

    // it lines itself up first, then goes straight in
    const loose = 1 - smooth(span(p, 0.1, 0.55));
    const inside = smooth(span(p, 0.35, 1));
    const turned = smooth(span(p, 1.15, 1.75));
    twirl = p > 0.3 ? 0 : Math.max(0, twirl - dt / 1.1);
    holder.position.set(
      0,
      HOLE_Y + loose * (0.34 + Math.sin(time * 0.9) * 0.09),
      mix(WAITING, HOME, inside) + loose * Math.sin(time * 0.7) * 0.05,
    );
    // the stem points into the shop; waiting, the key shows more of its face
    holder.rotation.set(0, Math.PI / 2 - loose * (0.3 + Math.sin(time * 0.6) * 0.06), loose * (-0.2 + Math.sin(time * 0.75) * 0.04));
    key.rotation.x = turned * (Math.PI / 2) + smooth(twirl) * Math.PI * 2;

    // the roof gives a small jump as the lock opens
    const now = span(p, 1.7, 1.72);
    if (now > opened) bounce.speed = 1.5;
    opened = now;
    bounce.speed += (-210 * bounce.by - 4 * bounce.speed) * dt;
    bounce.by += bounce.speed * dt;
    roof.scale.y = 1 + bounce.by;
    hems.forEach((flap, i) => {
      flap.rotation.x = Math.sin(time * 1.7 + i * 0.7) * 0.05 + bounce.speed * 0.12;
    });
    // the sign stands clear of the roof's top edge and turns back to face the visitor
    sign.position.set(0, 2.39 + bounce.by * 0.86, -0.05);
    sign.rotation.set(0, 0.62 + smooth(span(p, 1.5, 2)) * Math.PI + Math.sin(time * 0.7) * 0.07, 0);

    renderer.render(scene, camera);
  }

  function poke(x: number, y: number): boolean {
    ray.setFromCamera(new Vector2((x / side) * 2 - 1, 1 - (y / side) * 2), camera);
    if (ray.intersectObject(holder, true).length > 0) {
      if (twirl === 0) twirl = 1;
      return true;
    }
    if (ray.intersectObject(roof, true).length === 0) return false;
    bounce.speed = -1.4;
    return true;
  }

  function dispose() {
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      const material = o.material as ShaderMaterial;
      (material.uniforms.uMap?.value as Texture | undefined)?.dispose();
      material.dispose();
    });
    renderer.dispose();
  }

  await renderer.compileAsync?.(scene, camera);
  return {
    resize,
    soften(next) {
      level = next;
      sharpen();
    },
    render,
    poke,
    dispose,
  };
}
