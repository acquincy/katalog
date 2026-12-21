import { ShopCard, ShopName, Sticker } from "@/components/sticker";
import { cn } from "@/lib/utils";
import { LOGO, type LogoTone } from "@/lib/logo";

/**
 * Katalog's shared visual pieces: the logo, the shop card preview, prices,
 * stickers and dividers. All plain markup, usable from server or client components.
 * (The names come from the earlier printed-catalogue look; the drawing is the
 * Sticker direction, IDEA-WP-22-5.)
 */

/** The app mark: the three-moon K, large in an ink-outlined tile. */
export function LogoMark({
  className,
  tile = true,
  tone = "purple",
}: {
  className?: string;
  tile?: boolean;
  /** purple tile (the app), black tile (quiet places) or white tile (on violet) */
  tone?: LogoTone | "white";
}) {
  const fill = tone === "white" ? "#ffffff" : LOGO[tone];
  const mark = tone === "white" ? LOGO.black : "#ffffff";
  return (
    // The three-moon K (lib/logo.ts). Solid fills only, so hidden copies never break it.
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7 shrink-0", className)}>
      {tile && <rect x="0.75" y="0.75" width="30.5" height="30.5" rx="7" fill={fill} stroke={LOGO.black} strokeWidth="1.5" />}
      <g fill={tile ? mark : "currentColor"} transform={LOGO.transform}>
        {LOGO.strokes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export function Wordmark({ className, tone }: { className?: string; tone?: LogoTone | "white" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-heading text-base font-bold tracking-[-0.02em]", className)}>
      <LogoMark className="size-[2.1em]" tone={tone} />
      Katalog
    </span>
  );
}

/**
 * A shop card as customers will see it, used as the live preview while a seller
 * sets up or edits their shop: the roof, the checker, the name with its K badge.
 */
export function CatalogueCover({
  kicker = null,
  meta,
  name,
  tagline,
  heading = "h2",
  dim,
  avatar,
  className,
  children,
}: {
  /** a small label above the name; null leaves it out */
  kicker?: string | null;
  meta?: string;
  name: string;
  tagline?: string;
  heading?: "h1" | "h2" | "p";
  /** show the name as a placeholder (nothing typed yet) */
  dim?: boolean;
  /** the shop's profile photo, shown beside the name */
  avatar?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}) {
  const Heading = heading;
  return (
    <ShopCard className={cn("mr-[3px] mb-[3px]", className)}>
      <div className="px-4 pt-3 pb-4">
        {(kicker || meta) && (
          <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-white/80">
            <span>{kicker}</span>
            {meta && <span>{meta}</span>}
          </div>
        )}
        <div className="flex items-center gap-3.5">
          {avatar}
          <div className="min-w-0 flex-1">
            <Heading
              className={cn(
                "font-heading text-[1.25rem] leading-[1.15] font-extrabold tracking-[-0.03em] break-words",
                dim && "opacity-50",
              )}
            >
              <ShopName name={name} badge={!dim} />
            </Heading>
            {tagline && <p className="mt-1.5 text-sm leading-snug">{tagline}</p>}
            {children && <div className="mt-2">{children}</div>}
          </div>
        </div>
      </div>
    </ShopCard>
  );
}

/** A price, set bold in the display face. */
export function PriceTag({
  children,
  size = "md",
  className,
}: {
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "font-heading font-bold tracking-[-0.02em] whitespace-nowrap text-foreground tabular-nums",
        size === "sm" && "text-sm",
        size === "md" && "text-base",
        size === "lg" && "text-[1.375rem] leading-tight",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A small pill for "Sold out" and other things that need a look. */
export function Stamp({
  children,
  tone = "dark",
  className,
}: {
  children: React.ReactNode;
  tone?: "alert" | "dark" | "light" | "brand";
  className?: string;
}) {
  return (
    <Sticker
      tone={tone === "light" ? "white" : tone === "brand" ? "lavender" : "ink"}
      className={cn(tone === "alert" && "bg-stamp", className)}
    >
      {children}
    </Sticker>
  );
}

/** "#07" - the product's number, from its code (P7). Customers quote it in chat. */
export function ItemNo({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("text-[11px] font-semibold tracking-wide text-muted-foreground tabular-nums", className)}>
      #{code.replace(/^P/i, "").padStart(2, "0")}
    </span>
  );
}

/** A divider across a card. */
export function TearLine({ className }: { className?: string }) {
  return <div aria-hidden className={cn("border-t-[1.5px] border-ink", className)} />;
}
