/*
 * The shape of a shop's signboard: a rounded board whose top flows up into a round
 * arch, where the K sits. components/signboard.tsx draws it on the page and
 * lib/tiktok-post.ts on the TikTok post. GATE: IDEA-WP-22-12
 */

const near = (n: number) => Math.round(n * 100) / 100;

/** How everything on the board is sized against the arch's radius. */
export const ARCH = { rise: 1.36, inset: 0.15, reach: 1.4935 } as const;

/**
 * The same for a shop's own sign, whose arch holds the shop's picture: the picture sits
 * deeper in the board, so the sign stays short. `rise` is how far the arch stands above it.
 */
export const CREST = { rise: 0.74, inset: 0.1, reach: 1.1216 } as const;

type Shape = { /** how round the shoulders are */ flare: number; /** where the board's top edge is, down from the middle */ top: number };
const K_ARCH: Shape = { flare: 0.5, top: ARCH.rise - 1 };
const PICTURE_ARCH: Shape = { flare: 0.22, top: CREST.rise - 1 };

/** The arch from shoulder to shoulder, `r` round about 0,0, `inset` in from the edge. */
function arch(r: number, inset: number, shape = K_ARCH) {
  const round = r - inset;
  const flare = r * shape.flare + inset;
  const top = r * shape.top + inset;
  const low = top - flare;
  const wide = Math.sqrt((round + flare) ** 2 - low ** 2);
  const x = (wide * round) / (round + flare);
  const y = (low * round) / (round + flare);
  return { wide, top, flare, round, x, y };
}

/** The arch alone, on a grid where its radius is 100: filled down into the board, or the line inside it. */
export function archPath(line: boolean): string {
  const { wide, top, flare, round, x, y } = arch(100, line ? ARCH.inset * 100 : 0);
  const curve = `M${near(-wide)} ${near(top)}A${flare} ${flare} 0 0 0 ${near(-x)} ${near(y)}A${round} ${round} 0 0 1 ${near(x)} ${near(y)}A${flare} ${flare} 0 0 0 ${near(wide)} ${near(top)}`;
  return line ? curve : `${curve}V60H${near(-wide)}Z`;
}

/** The picture's arch on the same grid: filled as a whole disc, or the line inside it. */
export function crestPath(line: boolean): string {
  const { wide, top, flare, round, x, y } = arch(100, line ? CREST.inset * 100 : 0, PICTURE_ARCH);
  const f = near(flare);
  const curve = `M${near(-wide)} ${near(top)}A${f} ${f} 0 0 0 ${near(-x)} ${near(y)}A${near(round)} ${near(round)} 0 0 1 ${near(x)} ${near(y)}A${f} ${f} 0 0 0 ${near(wide)} ${near(top)}`;
  return line ? curve : `${curve}V20H${near(-wide)}Z`;
}

/** The whole board as one outline, `width` by `height`, for drawing on a canvas. */
export function signPath(width: number, height: number, r: number, inset = 0): string {
  const { wide, top, flare, round, x, y } = arch(r, inset);
  const mid = width / 2;
  const at = (across: number, down: number) => `${near(mid + across)} ${near(r + down)}`;
  const corner = Math.max(4, r * 0.43 - inset);
  const right = width - inset;
  const bottom = height - inset;
  const upper = r + top;
  return (
    `M${near(inset + corner)} ${near(upper)}L${at(-wide, top)}A${near(flare)} ${near(flare)} 0 0 0 ${at(-x, y)}` +
    `A${near(round)} ${near(round)} 0 0 1 ${at(x, y)}A${near(flare)} ${near(flare)} 0 0 0 ${at(wide, top)}` +
    `H${near(right - corner)}Q${near(right)} ${near(upper)} ${near(right)} ${near(upper + corner)}` +
    `V${near(bottom - corner)}Q${near(right)} ${near(bottom)} ${near(right - corner)} ${near(bottom)}` +
    `H${near(inset + corner)}Q${near(inset)} ${near(bottom)} ${near(inset)} ${near(bottom - corner)}` +
    `V${near(upper + corner)}Q${near(inset)} ${near(upper)} ${near(inset + corner)} ${near(upper)}Z`
  );
}

/** Up to this many letters a name stays on one line. */
const ONE_LINE = 15;
/** A single word longer than this may be broken across lines. */
const LONGEST = 20;

/**
 * How many letters the widest line of a name holds once it is set on the board: short
 * names on one line, longer ones split as evenly as their words allow over two or three.
 * The lettering is then sized so that this line fits.
 */
export function signLetters(name: string): number {
  const words = name.trim().split(/\s+/);
  const whole = words.join(" ").length;
  if (whole <= ONE_LINE) return Math.max(6, whole);
  const lines = whole > 32 ? 3 : 2;
  const longest = Math.max(...words.map((w) => w.length));
  // the narrowest width at which the words still break into that many lines
  for (let width = Math.max(longest, Math.ceil(whole / lines)); width < whole; width++) {
    let used = 1;
    let line = 0;
    for (const word of words) {
      if (line && line + 1 + word.length > width) {
        used++;
        line = word.length;
      } else line += (line ? 1 : 0) + word.length;
    }
    if (used <= lines) return Math.min(LONGEST, Math.max(9, width));
  }
  return Math.min(LONGEST, whole);
}
