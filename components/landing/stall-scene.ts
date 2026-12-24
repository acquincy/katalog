import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ColorManagement,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Raycaster,
  Scene,
  ShaderMaterial,
  Shape,
  Texture,
  TubeGeometry,
  Vector2,
  Vector3,
  Euler,
  WebGLRenderer,
} from "three";
import { BURST } from "@/components/sticker";
import { formatNaira } from "@/lib/money";
import { samplePhotoPath, type SamplePhoto } from "@/lib/sample-photos";
import { sharpness } from "@/lib/scrolling";
import { SOCIAL_GLYPHS, type GlyphPath, type SocialApp } from "@/lib/social-glyphs";
import {
  INK,
  VIOLET,
  DEEP,
  NIGHT,
  LAVENDER,
  LILAC,
  WHITE,
  span,
  smooth,
  mix,
  pop,
  size,
  type Pen,
  drawn,
  drawK,
  type Look,
  roundedShape,
  circleShape,
  addOutward,
  slab,
  createToon,
  awning,
} from "@/lib/toon";

/**
 * The landing page's 3D story: a phone that is also a market stall. One number,
 * `p`, runs it from 0 to 4 as the page scrolls:
 *
 *   0 the open stall · 1 the bare phone, pictures scattered · 2 pictures back on
 *   the shelves with prices · 3 one link running through every app · 4 the chat message
 *
 * Everything is drawn the Sticker way: flat fills with one hard shade, and an ink
 * outline that stays the same width on screen however far away a thing is.
 * Nothing may cut through anything else on the way: lib/stall-scene.test.ts runs the
 * whole story and checks.
 * Loaded on its own, after the page has painted. GATE: IDEA-WP-22-7, IDEA-WP-22-12
 */

/** How far the camera stands back, in the scene's own units. The poster image is taken from the same spot. */
const CAMERA_Y = 3;
const CAMERA_Z = 17;

/* ---------- drawing on canvases, for the flat faces ---------- */

function drawGlyph(pen: Pen, app: SocialApp, x: number, y: number, width: number, colour: string) {
  const paths: GlyphPath[] = SOCIAL_GLYPHS[app];
  pen.save();
  pen.translate(x - width / 2, y - width / 2);
  pen.scale(width / 24, width / 24);
  pen.fillStyle = colour;
  pen.strokeStyle = colour;
  pen.lineJoin = "round";
  for (const { d, stroke } of paths) {
    const path = new Path2D(d);
    if (stroke) {
      pen.lineWidth = stroke;
      pen.stroke(path);
    } else pen.fill(path);
  }
  pen.restore();
}

function photo(key: SamplePhoto): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = samplePhotoPath(key, true);
  });
}

/* ---------- what is on the stall ---------- */

type Pose = { at: [number, number, number]; turn: [number, number, number]; scale: number };

type Goods = { photo: SamplePhoto; kobo: number; shelf: Pose; scattered: Pose };

const ROW_LOW = -0.91;
const ROW_HIGH = 0.62;

const GOODS: Goods[] = [
  { photo: "shirt", kobo: 1_850_000, shelf: { at: [-0.95, ROW_HIGH, 0.62], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [-2.7, 2.1, 1.2], turn: [0.3, 0.6, 0.5], scale: 1.35 } },
  { photo: "handbag", kobo: 1_200_000, shelf: { at: [0, ROW_HIGH, 0.62], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [1.1, 3.35, 0.9], turn: [-0.4, -0.5, -0.35], scale: 1.2 } },
  { photo: "gold-heels", kobo: 2_700_000, shelf: { at: [0.95, ROW_HIGH, 0.62], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [2.75, 2.75, 0.4], turn: [0.2, -0.7, 0.3], scale: 1.2 } },
  { photo: "perfume", kobo: 1_550_000, shelf: { at: [-0.95, ROW_LOW, 0.95], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [-3.25, 0, 0.2], turn: [-0.2, 0.9, -0.4], scale: 1.15 } },
  { photo: "watch", kobo: 3_500_000, shelf: { at: [0, ROW_LOW, 0.95], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [-0.6, 1.1, 2.8], turn: [0.5, 0.35, 0.25], scale: 1.2 } },
  { photo: "headwrap", kobo: 950_000, shelf: { at: [0.95, ROW_LOW, 0.95], turn: [-0.07, 0, 0], scale: 1 }, scattered: { at: [2.9, 0.7, 1.3], turn: [-0.35, -0.45, -0.5], scale: 1.35 } },
  { photo: "fabric", kobo: 3_200_000, shelf: { at: [-2.2, -1.72, 1.3], turn: [-0.2, 0.4, 0], scale: 1.05 }, scattered: { at: [-1.95, -1.6, 2.8], turn: [0.15, 0.3, -0.7], scale: 1.3 } },
  { photo: "shorts", kobo: 800_000, shelf: { at: [2.2, -1.72, 1.3], turn: [-0.2, -0.4, 0], scale: 1.05 }, scattered: { at: [2.75, -1.3, 1.9], turn: [0.6, -0.3, 0.8], scale: 1.3 } },
];

type Spot = [number, number, number];
type CoinSpec = { app: SocialApp; r: number; home: Spot; near: Spot; tilt: [number, number]; thread: number };

/**
 * `home` is where the coin floats on a wide screen, `near` where it does on a phone, both
 * clear of the roof. `thread` is how far along the link's path it sits: in the order the link
 * passes them, so that no two ever swap places.
 */
const COINS: CoinSpec[] = [
  { app: "whatsapp", r: 0.74, home: [-2.95, 2.2, 1.3], near: [-2.1, 3, 0.9], tilt: [0.05, 0.42], thread: 0.44 },
  { app: "instagram", r: 0.72, home: [2.9, 1.95, 0.3], near: [2.2, 3.1, 0.7], tilt: [0.1, -0.55], thread: 0.68 },
  { app: "tiktok", r: 0.6, home: [3.05, 0.1, 0.9], near: [2.35, 0.4, 1.1], tilt: [-0.15, -0.45], thread: 0.9 },
  { app: "facebook", r: 0.52, home: [-3.2, 0.1, 0.9], near: [-2.35, 0.4, 1.1], tilt: [-0.1, 0.6], thread: 0.24 },
  { app: "telegram", r: 0.46, home: [-2, 3.55, -0.5], near: [-1.25, 3.75, -0.6], tilt: [0.2, 0.35], thread: 0.52 },
  { app: "x", r: 0.42, home: [1.85, 3.5, -0.4], near: [1.25, 3.72, -0.5], tilt: [0.2, -0.4], thread: 0.58 },
];

/** The path the link runs along, from the shop's name round through the apps. */
const STRING = new CatmullRomCurve3(
  [
    [0, -1.75, 1.7],
    [-1.7, -1.35, 2.1],
    [-2.9, 0.1, 1.2],
    [-2.9, 1.9, 0.6],
    [-1.5, 3.05, 1.2],
    [0.5, 3.35, 1.3],
    [2.3, 2.85, 1],
    [3.05, 1.4, 1],
    [2.75, -0.4, 1.5],
    [1.6, -1.45, 2.3],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
);

/** The link is a streak of light: its length as a part of the path, how thick, and its seconds under way and at rest. */
const TAIL = 0.3;
const THICK = 0.11;
const RUN = 4.2;
const REST = 1.3;

/* Fattest just behind its round head, thinning to nothing at the end of its tail. */
const STREAK = /* glsl */ `
  uniform float uHead; uniform float uShow;
  float fat(float along) {
    float behind = uHead - along;
    if (behind <= 0.0 || behind >= ${TAIL.toFixed(2)}) return 0.0;
    return uShow * pow(1.0 - behind / ${TAIL.toFixed(2)}, 0.7) * sqrt(min(1.0, behind / 0.012));
  }
  vec4 place(float f) {
    return projectionMatrix * modelViewMatrix * vec4(position - normal * ${THICK.toFixed(3)} * (1.0 - f), 1.0);
  }`;

/* ---------- the scene ---------- */

/** The most pixels the stage may have on a phone, and on anything wider. */
const PHONE_PIXELS = 900_000;
const WIDE_PIXELS = 4_000_000;

export type StallScene = {
  /** `full` is the height of the canvas when it runs on below the part the stall is fitted to */
  resize(width: number, height: number, full?: number): void;
  /** draws more softly, down from 1, for a device that cannot keep up */
  soften(level: number): void;
  /** `p` is where the story is, 0 to 4; pointer runs -1 to 1 across the stage */
  render(p: number, time: number, dt: number, pointer: { x: number; y: number }): void;
  /** spins the coin or bounces the roof under this point (in stage pixels); true if there was one */
  poke(x: number, y: number): boolean;
  dispose(): void;
};

export async function createStallScene(
  canvas: HTMLCanvasElement,
  /** stacked: the words are always above the stall, however wide the stage is */
  { stacked = false }: { stacked?: boolean } = {},
): Promise<StallScene> {
  // Colours go straight to the screen as written, so they match the page's own.
  ColorManagement.enabled = false;

  const css = getComputedStyle(document.documentElement);
  const title = css.getPropertyValue("--font-display") || "sans-serif";
  const text = css.getPropertyValue("--font-text") || "sans-serif";
  const [photos] = await Promise.all([
    Promise.all(GOODS.map((g) => photo(g.photo))),
    document.fonts.load(`800 40px ${title}`).catch(() => []),
    document.fonts.load(`600 40px ${text}`, "₦").catch(() => []),
  ]);

  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;

  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const camera = new PerspectiveCamera(30, 1, 1, 60);
  camera.position.set(0, CAMERA_Y, CAMERA_Z);
  camera.lookAt(0, 0.3, 0);

  const toon = createToon();
  const { outline, paint, piece } = toon;

  /* the round base */
  const base = piece(
    slab(circleShape(2.75), 0.3, 40),
    paint({
      front: LAVENDER,
      side: DEEP,
    }),
  );
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, -2.62, 0.35);
  root.add(base);

  /* the phone, its screen a camera roll of empty tiles */
  const phone = piece(
    slab(roundedShape(3.15, 5, 0.42), 0.36, 12),
    paint({
      front: "#1b1530",
      side: NIGHT,
      map: drawn(630, 1000, (pen) => {
        pen.fillStyle = INK;
        pen.fillRect(0, 0, 630, 1000);
        pen.fillStyle = LILAC;
        pen.beginPath();
        pen.roundRect(24, 24, 582, 952, 62);
        pen.fill();
        pen.fillStyle = INK;
        pen.beginPath();
        pen.roundRect(245, 46, 140, 34, 17);
        pen.fill();
        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 3; col++) {
            pen.fillStyle = (row + col) % 2 ? "#dcd2ff" : "#e6dfff";
            pen.beginPath();
            pen.roundRect(52 + col * 180, 112 + row * 164, 166, 150, 16);
            pen.fill();
          }
        }
      }),
    }),
  );
  root.add(phone);

  /* the roof: seven stripes, each with its own scalloped hem */
  const { roof, hems } = awning(toon, 3.9, 7);
  roof.position.set(0, 1.62, 0.18);
  root.add(roof);

  /* the sign on the roof: the K in its burst */
  const burstShape = new Shape(
    BURST.split(" ").map((pair) => {
      const [x, y] = pair.split(",").map(Number);
      return new Vector2((x - 60) / 60, (60 - y) / 60);
    }),
  );
  const sign = piece(
    slab(burstShape, 0.24, 1),
    paint({
      front: LAVENDER,
      side: VIOLET,
      both: true,
      map: drawn(256, 256, (pen) => {
        pen.fillStyle = LAVENDER;
        pen.fillRect(0, 0, 256, 256);
        drawK(pen, 128, 128, 166, INK);
      }),
    }),
  );
  root.add(sign);

  /* the shelf and the counter */
  const shelf = piece(slab(roundedShape(3.2, 0.13, 0.05), 0.72, 3), paint({ front: WHITE, side: WHITE }));
  shelf.position.set(0, -0.06, 0.5);
  root.add(shelf);

  const counter = piece(
    slab(roundedShape(3.5, 0.98, 0.1), 1.2, 4),
    paint({
      front: VIOLET,
      side: "#7a58ea",
    }),
  );
  counter.position.set(0, -2, 0.75);
  root.add(counter);

  const plate = piece(
    slab(roundedShape(2.3, 0.5, 0.25), 0.1, 10),
    paint({
      front: LAVENDER,
      side: VIOLET,
      map: drawn(690, 150, (pen) => {
        pen.fillStyle = LAVENDER;
        pen.fillRect(0, 0, 690, 150);
        pen.fillStyle = INK;
        pen.font = `700 74px ${text}`;
        pen.textAlign = "center";
        pen.textBaseline = "middle";
        pen.fillText("@amaka-styles", 345, 78);
      }),
    }),
  );
  plate.position.set(0, -1.98, 1.44);
  plate.rotation.z = 0.045;
  root.add(plate);

  /** how many pieces the link's path is cut into */
  const STEPS = 240;

  /* the products: a photo card each, with its price riding the bottom edge */
  const cardShape = slab(roundedShape(0.84, 1.1, 0.09), 0.09, 5);
  const priceShape = slab(roundedShape(0.76, 0.25, 0.125), 0.07, 8);
  const goods = GOODS.map((g, i) => {
    const holder = new Group();
    holder.add(
      piece(
        cardShape,
        paint({
          front: WHITE,
          side: "#e2dbff",
          map: drawn(336, 440, (pen) => {
            pen.fillStyle = WHITE;
            pen.fillRect(0, 0, 336, 440);
            pen.save();
            pen.beginPath();
            pen.roundRect(16, 16, 304, 408, 22);
            pen.clip();
            pen.drawImage(photos[i], 0, 32, 400, 536, 16, 16, 304, 408);
            pen.restore();
          }),
        }),
      ),
    );
    const price = piece(
      priceShape,
      paint({
        front: i % 2 ? WHITE : LAVENDER,
        side: VIOLET,
        map: drawn(304, 100, (pen) => {
          pen.fillStyle = i % 2 ? WHITE : LAVENDER;
          pen.fillRect(0, 0, 304, 100);
          pen.fillStyle = INK;
          pen.font = `700 58px ${text}`;
          pen.textAlign = "center";
          pen.textBaseline = "middle";
          pen.fillText(formatNaira(g.kobo), 152, 53);
        }),
      }),
    );
    price.position.set(i % 2 ? 0.05 : -0.05, -0.44, 0.1);
    price.rotation.z = i % 2 ? -0.05 : 0.06;
    holder.add(price);
    root.add(holder);
    return {
      holder,
      price,
      shelfAt: new Vector3(...g.shelf.at),
      shelfTurn: new Quaternion().setFromEuler(new Euler(...g.shelf.turn)),
      looseAt: new Vector3(...g.scattered.at),
      looseTurn: g.scattered.turn,
      shelfScale: g.shelf.scale,
      looseScale: g.scattered.scale,
    };
  });

  /* the apps, as thick coins, each with a face for when the link lights it up */
  /** a white rim outside a coin's ink one, as wide as `uWidth` says */
  const rim = (strength: number) =>
    new ShaderMaterial({
      uniforms: { uScreen: outline.uniforms.uScreen, uWidth: { value: 0 }, uInk: { value: new Color(WHITE) } },
      vertexShader: outline.vertexShader,
      fragmentShader: `uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, ${strength.toFixed(2)}); }`,
      side: outline.side,
      transparent: strength < 1,
      depthWrite: strength === 1,
      // behind the ink
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: strength < 1 ? 16 : 8,
    });
  /** how far along the path's length a coin is: `thread` counts from bend to bend instead */
  const alongOf = (thread: number) => {
    const spot = STRING.getPoint(thread);
    let best = 0;
    for (let i = 1; i <= STEPS; i++) {
      if (STRING.getPointAt(i / STEPS).distanceTo(spot) < STRING.getPointAt(best / STEPS).distanceTo(spot)) best = i;
    }
    return best / STEPS;
  };
  const coins = COINS.map((c, i) => {
    const main = c.app === "whatsapp";
    const face = main ? VIOLET : i % 2 ? LAVENDER : WHITE;
    const faceOf = (fill: string, ring: string, mark: string) =>
      drawn(320, 320, (pen) => {
        pen.fillStyle = fill;
        pen.fillRect(0, 0, 320, 320);
        pen.strokeStyle = ring;
        pen.lineWidth = 9;
        pen.beginPath();
        pen.arc(160, 160, 139, 0, Math.PI * 2);
        pen.stroke();
        drawGlyph(pen, c.app, 160, 160, 186, mark);
      });
    const look = paint({
      front: face,
      side: main ? NIGHT : DEEP,
      both: true,
      map: faceOf(face, main ? "#8163f3" : i % 2 ? "#a78ffb" : LAVENDER, main ? WHITE : INK),
      lit: faceOf("#6d3dff", WHITE, WHITE),
    });
    const disc = slab(circleShape(c.r), c.r * 0.42, 32);
    const holder = piece(disc, look);
    // the light round it when it is on: a clear ring, and a fainter one outside that
    const rims = [new Mesh(disc, rim(1)), new Mesh(disc, rim(0.45))];
    holder.add(...rims);
    root.add(holder);
    return { ...c, holder, look, rims, passed: alongOf(c.thread), homeAt: new Vector3(...c.home), nearAt: new Vector3(...c.near), spin: 0, speed: 0 };
  });

  /* the link: a streak that runs through the apps and is gone, so nothing looks tied together */
  const stringShape = addOutward(new TubeGeometry(STRING, STEPS, THICK, 7, false));
  const streak = { uHead: { value: 0 }, uShow: { value: 0 } };
  const string = new Group();
  string.add(
    new Mesh(
      stringShape,
      new ShaderMaterial({
        uniforms: streak,
        vertexShader: `${STREAK}
          void main() { gl_Position = place(fat(uv.x)); }`,
        fragmentShader: "void main() { gl_FragColor = vec4(1.0); }",
      }),
    ),
    // its ink outline thins out with it
    new Mesh(
      stringShape,
      new ShaderMaterial({
        uniforms: { ...streak, ...outline.uniforms },
        vertexShader: `${STREAK}
          attribute vec3 outward; uniform vec2 uScreen; uniform float uWidth;
          void main() {
            float f = fat(uv.x);
            vec4 at = place(f);
            vec2 away = (normalMatrix * outward).xy;
            at.xy += away / max(length(away), 0.001) * uWidth * smoothstep(0.12, 0.55, f) * 2.0 / uScreen * at.w;
            gl_Position = at;
          }`,
        fragmentShader: outline.fragmentShader,
        side: outline.side,
      }),
    ),
  );
  root.add(string);

  /* the message that lands in the seller's chat, and the answer */
  function bubble(w: number, h: number, tail: 1 | -1, look: Look): Group {
    const shape = roundedShape(w, h, 0.24);
    const flap = new Shape();
    flap.moveTo(tail * (w / 2 - 0.75), -h / 2 + 0.04);
    flap.lineTo(tail * (w / 2 - 0.28), -h / 2 - 0.34);
    flap.lineTo(tail * (w / 2 - 0.3), -h / 2 + 0.04);
    flap.closePath();
    const group = piece(slab(shape, 0.16, 8), paint(look));
    const corner = piece(slab(flap, 0.12, 1), paint({ front: look.front, side: look.side }));
    // slab() centres a shape's thickness only, so the flap already sits where it was drawn
    corner.position.z = -0.01;
    group.add(corner);
    return group;
  }
  const order = bubble(3.5, 2.05, -1, {
    front: WHITE,
    side: LAVENDER,
    map: drawn(1050, 615, (pen) => {
      pen.fillStyle = WHITE;
      pen.fillRect(0, 0, 1050, 615);
      pen.fillStyle = INK;
      pen.textBaseline = "middle";
      pen.font = `500 54px ${text}`;
      pen.fillText("Hi Amaka Styles, I’d like", 64, 92);
      pen.fillText("these from your shop:", 64, 160);
      pen.font = `700 54px ${text}`;
      pen.fillText("1 × Printed shirt (M)", 64, 270);
      pen.fillText("2 × Yellow handbag", 64, 346);
      pen.textAlign = "right";
      pen.fillText(formatNaira(1_850_000), 986, 270);
      pen.fillText(formatNaira(2_400_000), 986, 346);
      pen.fillStyle = LAVENDER;
      pen.beginPath();
      pen.roundRect(44, 430, 962, 128, 64);
      pen.fill();
      pen.fillStyle = INK;
      pen.font = `800 52px ${title}`;
      pen.textAlign = "left";
      pen.fillText("Total", 92, 497);
      pen.textAlign = "right";
      pen.fillText(formatNaira(4_250_000), 960, 497);
    }),
  });
  const reply = bubble(2.5, 0.8, 1, {
    front: VIOLET,
    side: NIGHT,
    map: drawn(750, 240, (pen) => {
      pen.fillStyle = VIOLET;
      pen.fillRect(0, 0, 750, 240);
      pen.fillStyle = WHITE;
      pen.font = `600 62px ${text}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText("Yes, I have it in M", 375, 122);
    }),
  });
  root.add(order, reply);

  /* ---------- moving it all ---------- */

  let width = 1;
  let height = 1;
  let full = 1;
  let level = 1;
  /** how far sideways loose things may go: less on a narrow phone */
  let reach = 1;
  let narrow = false;

  const at = new Vector3();
  const turn = new Quaternion();
  const euler = new Euler();
  const threadAt = new Vector3();
  const lean = { x: 0, y: 0 };
  /** how far the roof is stretched or squashed after a tap, and how fast that is changing */
  const bounce = { by: 0, speed: 0 };
  /** when the link first set off through the apps, or null while they are not lined up for it */
  let setOff: number | null = null;
  const ray = new Raycaster();

  function sharpen() {
    renderer.setPixelRatio(Math.max(0.9, sharpness(width, full, narrow ? PHONE_PIXELS : WIDE_PIXELS) * level));
    renderer.setSize(width, full, false);
  }

  function resize(w: number, h: number, whole = h) {
    width = Math.max(1, w);
    height = Math.max(1, h);
    full = Math.max(height, whole);
    narrow = stacked || width < 900;
    reach = narrow ? 0.8 : 1;
    sharpen();
    (outline.uniforms.uScreen.value as Vector2).set(width, full);
    outline.uniforms.uWidth.value = narrow ? 1.6 : 2.2;

    const { unit, x, y } = stallFrame(width, height, narrow);
    camera.fov = (Math.atan(height / (2 * CAMERA_Z * unit)) * 360) / Math.PI;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, -x, -y, width, full);
    camera.updateProjectionMatrix();
  }

  function render(p: number, time: number, dt: number, pointer: { x: number; y: number }) {
    // the shop folds away as the pictures scatter, then builds itself again
    const gone = span(p, 0.2, 0.8);
    const back = span(p, 1.25, 1.95);
    const shop = (from: number) => (p < 1 ? 1 - smooth(span(gone, from * 0.4, from * 0.4 + 0.5)) : pop(span(back, from * 0.5, from * 0.5 + 0.5)));
    // the sign and the roof are the first to go and the last to come back, so the pictures never fly through them
    const roofed = p < 1 ? 1 - smooth(span(gone, 0.05, 0.4)) : pop(span(back, 0.55, 0.95));
    const signed = p < 1 ? 1 - smooth(span(gone, 0, 0.25)) : pop(span(back, 0.7, 1));
    const threaded = smooth(span(p, 2.25, 2.95)) * (1 - smooth(span(p, 3.15, 3.55)));
    const chat = span(p, 3.35, 3.95);

    lean.x += (pointer.x - lean.x) * (1 - Math.exp(-dt * 4));
    lean.y += (pointer.y - lean.y) * (1 - Math.exp(-dt * 4));

    // which way the stall faces at each stop, with a full turn hidden in the rebuild
    const facing = [-0.42, 0.3, -0.12, 0.34, -0.3];
    const stop = Math.min(3, Math.floor(p));
    root.rotation.y =
      mix(facing[stop], facing[stop + 1], smooth(span(p - stop, 0.15, 0.9))) +
      smooth(span(p, 1.2, 1.95)) * Math.PI * 2 +
      Math.sin(time * 0.45) * 0.07 +
      lean.x * 0.16;
    root.rotation.x = lean.y * 0.06;
    root.position.y = Math.sin(time * 0.9) * 0.04;

    bounce.speed += (-210 * bounce.by - 4 * bounce.speed) * dt;
    bounce.by += bounce.speed * dt;
    roof.scale.set(1, size(roofed * (1 + bounce.by)), size(roofed));
    hems.forEach((flap, i) => {
      flap.rotation.x = Math.sin(time * 1.7 + i * 0.7) * 0.07 + bounce.speed * 0.16;
    });
    // the sign stands on the top edge of the roof, whatever size it is
    const signSize = size(signed * (narrow ? 0.78 : 0.85));
    sign.scale.setScalar(signSize);
    sign.position.set(0, 2.54 + signSize + bounce.by * 0.86, 0.35);
    sign.rotation.set(0, Math.sin(time * 0.8) * 0.4, -0.14 + Math.sin(time * 1.1) * 0.05);
    shelf.scale.set(size(shop(0.2)), 1, size(shop(0.2)));
    const stand = shop(0);
    counter.scale.set(size(stand), size(stand), size(stand));
    counter.position.y = mix(-2.5, -2, stand);
    plate.scale.setScalar(size(shop(0.8)));
    roof.visible = roofed > 0.01;
    sign.visible = signed > 0.01;
    shelf.visible = shop(0.2) > 0.01;
    counter.visible = stand > 0.01;
    plate.visible = shop(0.8) > 0.01;

    goods.forEach((g, i) => {
      const out = smooth(span(gone, 0.26 + i * 0.03, 0.78 + i * 0.03));
      const home = smooth(span(back, 0.1 + i * 0.03, 0.5 + i * 0.03));
      const loose = p < 1 ? out : 1 - home;
      const drift = time * 0.5 + i * 1.3;
      at.set(
        g.looseAt.x * reach + Math.sin(drift) * 0.16,
        g.looseAt.y + Math.cos(drift * 0.9) * 0.2,
        g.looseAt.z + Math.sin(drift * 0.7) * 0.15,
      );
      g.holder.position.lerpVectors(g.shelfAt, at, loose);
      // they fly in an arc, never through the phone, and drop onto the shelf from above
      g.holder.position.z += Math.sin(loose * Math.PI) * 1.4;
      g.holder.position.y += Math.sin(loose * Math.PI) * 0.25;
      // by then they are nearly upright and down to size
      const askew = loose * loose;
      const [rx, ry, rz] = g.looseTurn;
      euler.set(rx + Math.sin(drift) * 0.18, ry + Math.cos(drift * 0.8) * 0.3, rz + Math.sin(drift * 0.6) * 0.12);
      turn.setFromEuler(euler);
      g.holder.quaternion.slerpQuaternions(g.shelfTurn, turn, askew);
      g.holder.scale.setScalar(mix(g.shelfScale, g.looseScale * (narrow ? 0.9 : 1), askew));
      const priced = p < 1 ? 1 - smooth(span(gone, i * 0.04, 0.25 + i * 0.04)) : pop(span(p, 1.62 + i * 0.035, 1.82 + i * 0.035));
      g.price.visible = priced > 0.01;
      g.price.scale.setScalar(size(priced));
    });

    // once the apps are lined up the link runs through them, rests, and goes again
    if (threaded < 0.5) setOff = null;
    else if (threaded > 0.85) setOff ??= time;
    const lap = setOff === null ? 0 : (time - setOff) % (RUN + REST);
    const show = setOff === null ? 0 : smooth(span(threaded, 0.6, 0.95));
    const speed = (1 + TAIL) / RUN;
    const head = lap * speed;
    streak.uHead.value = head;
    streak.uShow.value = show;
    const from = Math.floor(Math.max(0, head - TAIL) * STEPS);
    const to = Math.ceil(Math.min(1, head) * STEPS);
    stringShape.setDrawRange(from * 7 * 6, Math.max(0, to - from) * 7 * 6);
    string.visible = show > 0.01 && to > from;

    coins.forEach((c, i) => {
      c.speed *= Math.exp(-dt * 1.6);
      c.spin += c.speed * dt;
      const wave = time * 0.8 + i * 1.9;
      const away = smooth(gone) * (1 - smooth(back));
      const { x, y, z } = narrow ? c.nearAt : c.homeAt;
      // out to the side and back, clear of the roof, and on a wide screen clear of the words too
      at.set(x * (1 + away * (narrow ? 0.45 : 0.3)), y + Math.sin(wave) * 0.12, z - away * 2.6);
      if (threaded > 0) {
        STRING.getPoint(c.thread, threadAt);
        threadAt.x *= reach;
        threadAt.z += 0.2; // the link passes behind the app's mark, not across it
        // they line up one after another, in the order the link will take them
        const along = smooth(span(threaded, c.thread - 0.4, c.thread));
        at.lerp(threadAt, along);
        at.z += Math.sin(along * Math.PI) * 0.9; // round the front of the sign
      }
      // it comes on as the link reaches it, and goes out slowly behind
      const since = lap - c.passed / speed;
      const lit = show * smooth(span(since, -0.15, 0.1)) * (1 - smooth(span(since, 0.45, 1.1)));
      c.look.uniforms.uLit.value = lit;
      c.rims.forEach((ring, far) => {
        ring.visible = lit > 0.01;
        ring.material.uniforms.uWidth.value = lit * (far ? 13 : 6.5) * (narrow ? 0.75 : 1);
      });
      let grow = (narrow ? 0.8 : 1) * (1 - away * 0.25) * (1 + lit * 0.1);
      if (c.app === "whatsapp" && chat > 0) {
        at.lerp(threadAt.set(narrow ? -1.55 : -2.6, 2.75, 2.2), smooth(chat));
        grow = mix(grow, 1.2, smooth(chat));
      }
      c.holder.position.copy(at);
      // coins face the visitor, whichever way the stall has turned
      c.holder.rotation.set(
        c.tilt[0] + Math.sin(wave * 0.7) * 0.16,
        c.tilt[1] * (1 - threaded * 0.6) + Math.sin(wave * 0.6) * 0.28 + c.spin - root.rotation.y + threaded * Math.PI * 2,
        Math.sin(wave * 0.5) * 0.1,
      );
      c.holder.scale.setScalar(size(grow));
    });
    string.scale.x = reach;

    const said = pop(span(chat, 0.25, 0.75));
    // the outline keeps its width at any size, so what is not there must be hidden, not just tiny
    order.visible = said > 0.01;
    order.scale.setScalar(size(said * (narrow ? 0.9 : 1.08)));
    order.position.set(narrow ? 0.12 : -0.95, 0.95 + Math.sin(time * 0.9) * 0.05, 2.9);
    order.rotation.set(0, -root.rotation.y + 0.16, 0.03);
    const answered = pop(span(chat, 0.62, 1));
    reply.visible = answered > 0.01;
    reply.scale.setScalar(size(answered));
    reply.position.set(narrow ? 0.85 : 1.35, -1.05 + Math.sin(time * 0.9 + 1) * 0.05, 3.2);
    reply.rotation.set(0, -root.rotation.y - 0.12, -0.03);

    renderer.clear();
    renderer.render(scene, camera);
  }

  function poke(x: number, y: number): boolean {
    ray.setFromCamera(new Vector2((x / width) * 2 - 1, 1 - (y / full) * 2), camera);
    const hit = coins.find((c) => ray.intersectObject(c.holder, true).length > 0);
    if (hit) {
      hit.speed = 16;
      return true;
    }
    if (!roof.visible || ray.intersectObject(roof, true).length === 0) return false;
    bounce.speed = -1.5;
    return true;
  }

  function dispose() {
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      const material = o.material as ShaderMaterial;
      (material.uniforms.uMap?.value as Texture | undefined)?.dispose();
      (material.uniforms.uLitMap?.value as Texture | undefined)?.dispose();
      material.dispose();
    });
    renderer.dispose();
  }

  // everything is made ready now, a little at a time: otherwise each picture would hold up
  // the scroll at the moment it first comes into view
  await renderer.compileAsync?.(scene, camera);
  const maps = new Set<Texture>();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const { uMap, uLitMap } = (o.material as ShaderMaterial).uniforms;
    for (const map of [uMap, uLitMap]) if (map?.value) maps.add(map.value as Texture);
  });
  for (const map of maps) {
    renderer.initTexture?.(map);
    await new Promise((done) => setTimeout(done));
  }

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

/**
 * Where the stall sits on a stage of this size: `unit` is how many pixels one
 * scene unit takes, `x` and `y` how far its middle is from the stage's middle.
 * The CSS for the still picture (`.stall-poster` in globals.css) repeats these sums.
 */
export function stallFrame(width: number, height: number, stacked = width < 900): { unit: number; x: number; y: number } {
  if (stacked) {
    // on a phone the words take the top 235px, or half of a very short screen, and the stall
    // fills what is left (as .stall-poster does in globals.css)
    const words = Math.min(235, height * 0.5);
    const unit = Math.min((height - words) / 8.3, width * 0.148);
    return { unit, x: 0, y: words / 2 + unit * 0.27 };
  }
  return { unit: Math.min(height * 0.114, width * 0.066), x: width * 0.215, y: height * 0.015 };
}
