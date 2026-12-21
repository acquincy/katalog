import { LOGO } from "@/lib/logo";
import { cn } from "@/lib/utils";

/**
 * The pieces of the "Sticker" look that more than one screen shares: the shop
 * roof, the K badge, sticker pills and the app glyphs. Plain markup, usable from
 * server or client components. GATE: IDEA-WP-22-5
 */

const STRIPES = 9;

/** The striped shop roof that tops every shop card: slanted stripes over a scalloped edge. */
export function Awning({ className }: { className?: string }) {
  const top = (i: number) => 10 + (i * 340) / STRIPES;
  return (
    <svg
      aria-hidden
      viewBox="0 0 360 38"
      preserveAspectRatio="none"
      className={cn("block h-[38px] w-full", className)}
    >
      {Array.from({ length: STRIPES }, (_, i) => (
        <polygon
          key={`s${i}`}
          points={`${top(i)},0 ${top(i + 1)},0 ${(i + 1) * 40},26 ${i * 40},26`}
          fill={i % 2 === 0 ? "#efeaff" : "#3f22a8"}
        />
      ))}
      {Array.from({ length: STRIPES }, (_, i) => (
        <path
          key={`f${i}`}
          d={`M${i * 40} 26H${(i + 1) * 40}V30A20 7 0 0 1 ${i * 40} 30Z`}
          fill={i % 2 === 0 ? "#cdbfff" : "#2c1680"}
          stroke="#0b0b10"
          strokeWidth="1.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <path d="M0 26H360" fill="none" stroke="#0b0b10" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const BURST =
  "118,60 104.4,71.9 110.2,89 92.5,92.5 89,110.2 71.9,104.4 60,118 48.1,104.4 31,110.2 27.5,92.5 9.8,89 15.6,71.9 2,60 15.6,48.1 9.8,31 27.5,27.5 31,9.8 48.1,15.6 60,2 71.9,15.6 89,9.8 92.5,27.5 110.2,31 104.4,48.1";

/** The K in a lavender burst: sits right after a shop's name, like a tick. Sized by the text around it. */
export function KBadge({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="Katalog shop"
      className={cn("ml-[0.3em] inline-block size-[1.05em] shrink-0 -rotate-[8deg] align-[-0.14em]", className)}
    >
      <polygon points={BURST} fill="#cdbfff" stroke="#0b0b10" strokeWidth="7" strokeLinejoin="round" />
      <g fill="#0b0b10" transform="translate(60 60) scale(2.45) translate(-16.6 -16)">
        {LOGO.strokes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

/**
 * A shop's name with its K badge. The badge is tied to the last word, so on a
 * narrow card it never drops to a line of its own.
 */
export function ShopName({ name, badge = true }: { name: string; badge?: boolean }) {
  if (!badge) return <>{name}</>;
  const words = name.trim().split(/\s+/);
  const last = words.pop() ?? "";
  return (
    <>
      {words.length > 0 && `${words.join(" ")} `}
      <span className={last.length <= 14 ? "whitespace-nowrap" : undefined}>
        {last}
        <KBadge />
      </span>
    </>
  );
}

/** A small tilted pill: the price on a product, the @username on a shop card, "Sold out". */
export function Sticker({
  children,
  tone = "lavender",
  tilt = true,
  className,
}: {
  children: React.ReactNode;
  tone?: "lavender" | "ink" | "white";
  tilt?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-[26px] max-w-full items-center rounded-full px-[11px] text-[13px] leading-none font-semibold whitespace-nowrap",
        tone === "lavender" && "ink-line bg-lavender text-ink",
        tone === "white" && "ink-line bg-white text-ink",
        tone === "ink" && "bg-ink text-white",
        tilt && "-rotate-2",
        className,
      )}
    >
      {children}
    </span>
  );
}

/**
 * The violet shop card: the roof on top, tone-on-tone checker below. Used for the
 * seller's own card, the customer's view of the shop and the previews while editing.
 */
export function ShopCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("checker sticker overflow-hidden rounded-xl text-white", className)}>
      <Awning />
      {children}
    </section>
  );
}

/* ---------- icons the design draws its own way ---------- */

type IconProps = { className?: string };

/** A plain chat bubble, for "chat with the seller". */
export function ChatIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-[18px] shrink-0", className)}
    >
      <path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.5Z" />
    </svg>
  );
}

/** A shopping trolley: the cart is a cart, not a bag. */
export function TrolleyIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-5 shrink-0", className)}
    >
      <circle cx="9.5" cy="20" r="1.3" />
      <circle cx="18" cy="20" r="1.3" />
      <path d="M2.5 3.5h2.7l2.4 11.4a1.6 1.6 0 0 0 1.6 1.3h8.3a1.6 1.6 0 0 0 1.6-1.3l1.4-7.4H6.1" />
    </svg>
  );
}

/** A little shop front, for "View shop". */
export function StoreIcon({ className }: IconProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn("size-[17px] shrink-0", className)}
    >
      <path d="M4.5 11v9h15v-9" />
      <path d="M3 8.5 5 4h14l2 4.5a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" />
      <path d="M10 20v-4.500h4V20" />
    </svg>
  );
}

/* The five apps a shop is shared to, drawn bold so each nearly fills its circle. */

export function WhatsAppGlyph({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("shrink-0", className)}>
      <path
        d="M20.5 11.6a8.5 8.5 0 0 1-12.5 7.5L3.5 20.5l1.5-4.3a8.5 8.5 0 1 1 15.5-4.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path
        d="M9.100 7.600c-.7.6-.9 1.600-.5 2.600 1 2.300 2.800 4.100 5.100 5.100 1 .4 2 .2 2.600-.5l.5-.7-2-1.300-.9.800c-1.100-.6-2-1.500-2.600-2.600l.8-.9-1.300-2z"
        fill="currentColor"
      />
    </svg>
  );
}

export function InstagramGlyph({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className={cn("shrink-0", className)}>
      <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4.8" />
      <circle cx="12" cy="12" r="3.8" />
      <circle cx="16.8" cy="7.200" r="1.150" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function FacebookGlyph({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={cn("shrink-0", className)}>
      <path d="M13.900 21.500v-8h2.700l.5-3.300h-3.200V8.300c0-1 .3-1.600 1.700-1.600h1.700V3.700c-.3 0-1.400-.1-2.500-.1-2.600 0-4.300 1.500-4.300 4.400v2.200H7.600v3.300h2.900v8z" />
    </svg>
  );
}

export function XGlyph({ className }: IconProps) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0.7"
      strokeLinejoin="round"
      className={cn("shrink-0", className)}
    >
      <path d="M18.244 2.250h3.308l-7.227 8.260 8.502 11.240H16.170l-5.214-6.817L4.990 21.750H1.680l7.730-8.835L1.254 2.250H8.080l4.713 6.231zm-1.161 17.520h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function TelegramGlyph({ className }: IconProps) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={cn("shrink-0", className)}>
      <path d="M20.300 4.300 3.500 10.800c-.9.4-.9 1 0 1.300l4.200 1.300 1.600 5.100c.2.6.5.7 1 .3l2.400-2 4.300 3.200c.7.4 1.200.2 1.400-.7l2.900-13.600c.3-1-.3-1.600-1-1.400zM8.900 13l8-5c.4-.3.7-.1.4.2l-6.500 6-.3 2.900z" />
    </svg>
  );
}
