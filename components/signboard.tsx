import { MapPin } from "lucide-react";
import { Awning } from "@/components/roof";
import { BURST } from "@/components/sticker";
import { LOGO } from "@/lib/logo";
import { archPath, crestPath, signLetters } from "@/lib/sign";
import { cn } from "@/lib/utils";

/*
 * Two signs. ShopFront (at the bottom) is every shop's own: one solid board built into the
 * front, with the shop's picture in its arch. Signboard is Katalog's: a black board with
 * the K in its arch, hung on rods, for the landing page and a closed shop. By day it is
 * painted; at night (`lit`) the line inside its edge glows. Plain markup that sizes itself
 * (styles under "signboard" and "shop sign" in globals.css), so it takes a name of any
 * length. GATE: IDEA-WP-22-12, IDEA-WP-22-14
 */

/** The K in its burst, without an outline: it always sits on the black board. */
function Mark() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className="board-mark">
      <polygon points={BURST} fill="#cdbfff" />
      <g fill="#0b0b10" transform="translate(60 60) scale(2.45) translate(-16.6 -16)">
        {LOGO.strokes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

const EDGE = archPath(false);
const LINE = archPath(true);

/** The line inside the edge: two sides, the bottom between them, and the arch that joins them. */
function InnerLine({ glow }: { glow?: boolean }) {
  return (
    <span aria-hidden className={cn("board-line", glow && "board-glow")}>
      <i />
      <i />
      <i />
      <svg viewBox="-150 -100 300 160" className="board-arch">
        <path d={LINE} fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}

export function Signboard({
  children,
  size = "md",
  lit,
  hang,
  rods,
  className,
}: {
  /** what the board says: a SignName, and any lines under it */
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** glowing, for the dark half of a page */
  lit?: boolean;
  /** what hangs beneath: one or more Hang */
  hang?: React.ReactNode;
  /** the two rods it hangs from, running up behind whatever is above */
  rods?: boolean;
  className?: string;
}) {
  return (
    <div data-size={size} className={cn("board", lit && "board-lit", className)}>
      <div className="board-face">
        {rods && <span aria-hidden className="board-rods" />}
        <svg aria-hidden viewBox="-150 -100 300 160" className="board-arch">
          <path d={EDGE} fill="#0b0b10" />
        </svg>
        <div className="board-body">
          {lit && <InnerLine glow />}
          <InnerLine />
          <div className="relative">{children}</div>
        </div>
        <Mark />
      </div>
      {hang && <div className="board-hang">{hang}</div>}
    </div>
  );
}

/** The big words on a board, sized so their widest line always fits. */
export function SignName({ children, as: Tag = "p", dim }: { children: string; as?: "h1" | "h2" | "p"; dim?: boolean }) {
  return (
    <Tag className={cn("board-name", dim && "opacity-55")} style={{ "--letters": signLetters(children) } as React.CSSProperties}>
      {children}
    </Tag>
  );
}

/** One thing hanging under a board, swaying a little on its two hooks. */
export function Hang({ children, late = 0 }: { children: React.ReactNode; /** seconds out of step with the others */ late?: number }) {
  return (
    <div className="hang" style={late ? { animationDelay: `${-late}s` } : undefined}>
      {children}
    </div>
  );
}

/** The @username on its own little plaque. */
export function Plaque({ children, small }: { children: React.ReactNode; small?: boolean }) {
  return (
    <span
      className={cn(
        "ink-line flex max-w-full items-center rounded-[10px] bg-lavender font-bold whitespace-nowrap text-ink",
        small ? "h-8 px-3.5 text-[15px]" : "h-[38px] px-[18px] text-[17px] md:h-[42px] md:px-5 md:text-xl",
      )}
    >
      <span className="truncate">{children}</span>
    </span>
  );
}

/** One line under the name: where the shop is and its number, each by its icon. */
export function SignDetails({ location, phone }: { location?: string | null; phone: React.ReactNode }) {
  return (
    <div className="mt-1.5 flex max-w-full flex-wrap items-center justify-center gap-x-[18px] gap-y-1 text-sm font-medium text-[#d9d0ff] md:mt-2 md:text-base">
      {location && (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin aria-hidden className="size-4 shrink-0" strokeWidth={2} />
          <span className="truncate">{location}</span>
        </span>
      )}
      {phone}
    </div>
  );
}

const CREST_EDGE = crestPath(false);
const CREST_LINE = crestPath(true);

/** Katalog's seal on a shop's picture: the K in a violet burst edged in white. It makes no claim about the shop. */
function Seal() {
  return (
    <span aria-hidden className="shop-seal">
      <svg viewBox="-8 -8 136 136">
        <polygon points={BURST} fill="#fff" stroke="#fff" strokeWidth="15" strokeLinejoin="round" />
        <polygon points={BURST} fill="#5b34d9" />
        <g fill="#fff" transform="translate(60 60) scale(2.45) translate(-16.6 -16)">
          {LOGO.strokes.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
      </svg>
    </span>
  );
}

/**
 * A shop's front: the roof from edge to edge of the screen, and the shop's sign built in
 * under it, from wall to wall. The sign is one solid piece: the arch holds the shop's
 * picture, and what can be tapped sits in the board on either side of it, so the sign
 * stays short and the products show on the first screen. The same for the customer and
 * the seller. `boxed` keeps it inside a card, for the previews while a shop is set up or
 * edited. GATE: IDEA-WP-22-14
 */
export function ShopFront({
  picture,
  children,
  left,
  right,
  foot,
  boxed,
  className,
}: {
  /** the shop's picture, or its initials: a ShopAvatar */
  picture: React.ReactNode;
  /** the name, and any lines under it */
  children: React.ReactNode;
  /** one button on either side of the picture; give it the class `sign-key` */
  left?: React.ReactNode;
  right?: React.ReactNode;
  /** what stands at the bottom of a boxed front: a shelf, say */
  foot?: React.ReactNode;
  boxed?: boolean;
  className?: string;
}) {
  return (
    <section className={cn("front", boxed ? "front-boxed" : "front-wide", className)}>
      <Awning className="front-roof" />
      <div className="front-ground">
        <div className="shop-sign">
          <span aria-hidden className="shop-posts" />
          <span aria-hidden className="shop-board">
            <i />
            <i />
            <i />
          </span>
          <svg aria-hidden viewBox="-150 -100 300 200" className="shop-arch">
            <path d={CREST_EDGE} fill="#0b0b10" />
            <path d={CREST_LINE} fill="none" stroke="#cdbfff" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="shop-top">
            <div className="shop-side">{left}</div>
            <div className="shop-picture">
              {picture}
              <Seal />
            </div>
            <div className="shop-side">{right}</div>
          </div>
          <div className="shop-words">{children}</div>
        </div>
        {foot}
      </div>
    </section>
  );
}
