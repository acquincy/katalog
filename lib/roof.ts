/*
 * The striped shop roof, as shapes: puffed canvas on a pole, each stripe with a lit
 * side and a shaded one, rolled over the front and hanging down in a thick scalloped
 * hem. Its front edge is held up by springs, one at each seam, so it dips where it is
 * pressed and bounces when it is let go. Drawn on a 360 x 54 grid that is stretched to
 * the width of the shop. Used by components/roof.tsx. GATE: IDEA-WP-22-10
 */

export const ROOF = { width: 360, height: 54 };

const STRIPES = 9;
const WIDE = ROOF.width / STRIPES;
/** where the canvas leaves the pole, and where its front edge rests */
const POLE = 6;
const FRONT = 35;
/** how far the stripes lean in at the top, how round they are, and how deep the hem is */
const LEAN = 11;
const PUFF = 3.5;
const SIDE = 4;
const SCALLOP = 9;
const THICK = 3;
/** points along the edge of one stripe */
const FINE = 10;

export type Bend = {
  /** how far each seam's front edge has dropped, left to right */
  front: number[];
  /** how much longer or shorter each scallop hangs */
  hang: number[];
};

export const AT_REST: Bend = { front: Array(STRIPES + 1).fill(0), hang: Array(STRIPES).fill(0) };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const spot = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** Every colour of the roof with the shape it fills, in the order they are painted. */
export function roofShapes({ front, hang }: Bend) {
  const topX = (at: number) => LEAN + (at * (ROOF.width - LEAN * 2)) / STRIPES;
  /** the front edge at `s` of the way across stripe `i` */
  const edge = (i: number, s: number) => FRONT + mix(front[i], front[i + 1], s) + PUFF * 4 * s * (1 - s);
  const hem = (i: number, s: number) => edge(i, s) + SIDE + (SCALLOP + hang[i]) * Math.sqrt(4 * s * (1 - s));

  /** the part of stripe `i` between two heights, from `a` to `b` of the way across */
  function band(i: number, a: number, b: number, upper: (s: number) => [number, number], lower: (s: number) => [number, number]) {
    const points: string[] = [];
    for (let n = 0; n <= FINE; n++) points.push(spot(...upper(mix(a, b, n / FINE))));
    for (let n = FINE; n >= 0; n--) points.push(spot(...lower(mix(a, b, n / FINE))));
    return `M${points.join("L")}Z`;
  }
  const slope = (i: number, a: number, b: number, from = 0, to = 1) => {
    const at = (t: number) => (s: number): [number, number] => [mix(topX(i + s), (i + s) * WIDE, t), mix(POLE, edge(i, s), t)];
    return band(i, a, b, at(from), at(to));
  };
  const flap = (i: number, a: number, b: number, drop = 0) =>
    band(i, a, b, (s) => [(i + s) * WIDE, edge(i, s)], (s) => [(i + s) * WIDE, hem(i, s) + drop]);

  const every = (odd: 0 | 1 | null, shape: (i: number) => string) =>
    Array.from({ length: STRIPES }, (_, i) => (odd === null || i % 2 === odd ? shape(i) : "")).join("");

  const whole = Array.from({ length: STRIPES * FINE + 1 }, (_, n) => {
    const i = Math.min(STRIPES - 1, Math.floor(n / FINE));
    return spot((n / FINE) * WIDE, edge(i, n / FINE - i));
  });

  return [
    // the back of the hem shows below it: that is its thickness
    { key: "under", fill: "#1d0f58", line: true, d: every(null, (i) => flap(i, 0, 1, THICK)) },
    { key: "pale", fill: "#efeaff", d: every(0, (i) => slope(i, 0, 1)) },
    { key: "pale-lit", fill: "#ffffff", d: every(0, (i) => slope(i, 0.12, 0.34)) },
    { key: "pale-shade", fill: "#cbbcff", d: every(0, (i) => slope(i, 0.74, 1)) },
    { key: "dark", fill: "#5b34d9", d: every(1, (i) => slope(i, 0, 1)) },
    { key: "dark-lit", fill: "#8a68f5", d: every(1, (i) => slope(i, 0.12, 0.34)) },
    { key: "dark-shade", fill: "#3a1fa0", d: every(1, (i) => slope(i, 0.74, 1)) },
    { key: "pale-flap", fill: "#cdbfff", line: true, d: every(0, (i) => flap(i, 0, 1)) },
    { key: "pale-flap-shade", fill: "#a994f2", d: every(0, (i) => flap(i, 0.74, 0.985)) },
    { key: "dark-flap", fill: "#3f22a8", line: true, d: every(1, (i) => flap(i, 0, 1)) },
    { key: "dark-flap-shade", fill: "#2c1680", d: every(1, (i) => flap(i, 0.74, 0.985)) },
    // the outline, over the fills: down the left, along the front, up the right
    { key: "outline", line: true, d: `M${spot(LEAN, POLE)}L${whole.join("L")}L${spot(ROOF.width - LEAN, POLE)}` },
  ] as { key: string; fill?: string; line?: boolean; d: string }[];
}

/* ---------- the bounce ---------- */

/** How springy each seam is, how much it takes its neighbours along, and how soon it settles. */
const SPRING = 230;
const SHARE = 170;
const CALM = 3;
/** The hem hangs loose, so it swings a little after the edge it hangs from. */
const HEM_SPRING = 330;
const HEM_CALM = 5;
const HEM_TUG = 0.55;
const STEP = 1 / 240;
/** How deep a finger can press, and how far to either side the canvas goes with it. */
const DEEP = 14;
const REACH = 52;

export type Bounce = {
  readonly bend: Bend;
  readonly awake: boolean;
  /** holds the roof down at `x` (0 to 360) until `release` */
  press(x: number): void;
  release(): void;
  /** a knock downwards; at one place, or the whole roof when `x` is left out */
  knock(speed: number, x?: number): void;
  step(seconds: number): void;
};

export function createBounce(): Bounce {
  const front = [...AT_REST.front];
  const hang = [...AT_REST.hang];
  const speed = front.map(() => 0);
  const swing = hang.map(() => 0);
  let finger: number | null = null;
  let awake = false;
  let spare = 0;

  const nearness = (seam: number, x: number) => Math.exp(-(((seam * WIDE - x) / REACH) ** 2));

  function once() {
    const pull = front.map((y, i) => {
      const left = front[i - 1] ?? y;
      const right = front[i + 1] ?? y;
      return -SPRING * y + SHARE * (left + right - 2 * y) - CALM * speed[i];
    });
    let most = 0;
    front.forEach((_, i) => {
      speed[i] += pull[i] * STEP;
      front[i] += speed[i] * STEP;
      if (finger !== null) {
        const near = nearness(i, finger);
        front[i] = mix(front[i], DEEP * near, near * 0.12);
        speed[i] *= 1 - near * 0.12;
      }
      most = Math.max(most, Math.abs(front[i]), Math.abs(speed[i]) * 0.06);
    });
    hang.forEach((_, i) => {
      const tug = -HEM_TUG * (pull[i] + pull[i + 1]) * 0.5;
      swing[i] += (tug - HEM_SPRING * hang[i] - HEM_CALM * swing[i]) * STEP;
      hang[i] = Math.max(-SCALLOP * 0.7, Math.min(SCALLOP, hang[i] + swing[i] * STEP));
      most = Math.max(most, Math.abs(hang[i]), Math.abs(swing[i]) * 0.06);
    });
    if (finger === null && most < 0.05) {
      for (const all of [front, hang, speed, swing]) all.fill(0);
      awake = false;
    }
  }

  return {
    bend: { front, hang },
    get awake() {
      return awake;
    },
    press(x) {
      finger = x;
      awake = true;
    },
    release() {
      finger = null;
    },
    knock(push, x) {
      awake = true;
      front.forEach((_, i) => (speed[i] += push * (x === undefined ? 1 : nearness(i, x))));
    },
    step(seconds) {
      if (!awake) return;
      spare = Math.min(0.06, spare + seconds);
      for (; spare >= STEP && awake; spare -= STEP) once();
    },
  };
}
