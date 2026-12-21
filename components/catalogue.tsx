import { formatNaira } from "@/lib/money";
import { cn } from "@/lib/utils";
import { LOGO, type LogoTone } from "@/lib/logo";

/**
 * Katalog's shared visual pieces: the logo, the violet hero, prices, badges and
 * dividers. All plain markup, usable from server or client components.
 * (The names come from the earlier printed-catalogue look; IDEA-WP-22-4.)
 */

/** The app mark: a white K on a violet tile, with a small gold dot like a price-tag hole. */
export function LogoMark({
  className,
  tile = true,
  tone = "purple",
}: {
  className?: string;
  tile?: boolean;
  /** purple tile (the app) or black tile (quiet, premium places) */
  tone?: LogoTone;
}) {
  return (
    // The three-moon K (lib/logo.ts). Solid fills only, so hidden copies never break it.
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7 shrink-0", className)}>
      {tile && <rect width="32" height="32" rx="7" fill={LOGO[tone]} />}
      <g fill={tile ? "white" : "currentColor"} transform={LOGO.transform}>
        {LOGO.strokes.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  );
}

export function Wordmark({ className, tone }: { className?: string; tone?: LogoTone }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-[-0.04em]", className)}>
      <LogoMark className="size-[1.4em]" tone={tone} />
      Katalog
    </span>
  );
}

/** The violet hero behind a shop's name. */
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
    <section
      className={cn(
        "bg-hero relative isolate overflow-hidden rounded-3xl text-jacket-foreground shadow-soft",
        className,
      )}
    >
      {/* fine rings in the corner, for depth */}
      <svg aria-hidden className="pointer-events-none absolute -top-16 -right-16 -z-10 size-64 opacity-[0.14]" viewBox="0 0 200 200">
        {[30, 50, 70, 90].map((r) => (
          <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="white" strokeWidth="1.2" />
        ))}
      </svg>
      <div className="p-5 sm:p-6">
        {(kicker || meta) && (
          <div className="mb-3 flex items-center justify-between gap-3 text-xs font-semibold tracking-wide text-white/75 uppercase">
            <span>{kicker}</span>
            {meta && <span>{meta}</span>}
          </div>
        )}
        <div className="flex items-center gap-3.5">
          {avatar}
          <div className="min-w-0">
            <Heading
              className={cn(
                "text-[1.65rem] leading-[1.1] font-extrabold tracking-tight text-balance break-words sm:text-3xl",
                dim && "opacity-50",
              )}
            >
              {name}
            </Heading>
            {tagline && <p className="mt-1 text-sm leading-snug text-white/80">{tagline}</p>}
          </div>
        </div>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </section>
  );
}

/** A price, set bold. Pass the old price as `was` to show it struck through. */
export function PriceTag({
  children,
  was,
  size = "md",
  className,
}: {
  children: React.ReactNode;
  /** the former price in kobo, shown struck through when higher */
  was?: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span
        className={cn(
          "font-extrabold tracking-tight whitespace-nowrap text-foreground tabular-nums",
          size === "sm" && "text-sm",
          size === "md" && "text-base",
          size === "lg" && "text-[1.75rem] leading-tight",
        )}
      >
        {children}
      </span>
      {was != null && was > 0 && (
        <s
          className={cn(
            "font-medium whitespace-nowrap text-muted-foreground tabular-nums",
            size === "lg" ? "text-base" : "text-xs",
          )}
        >
          {formatNaira(was)}
        </s>
      )}
    </span>
  );
}

/** A small rose pill for "Sold out", "-20%" and other things that need a look. */
export function Stamp({
  children,
  tone = "alert",
  className,
}: {
  children: React.ReactNode;
  tone?: "alert" | "dark" | "light" | "brand";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-lg px-2.5 text-[11px] leading-none font-bold tracking-wide whitespace-nowrap uppercase",
        tone === "alert" && "bg-stamp text-white",
        tone === "dark" && "bg-foreground/80 text-white backdrop-blur",
        tone === "light" && "bg-white/90 text-foreground shadow-sm backdrop-blur",
        tone === "brand" && "bg-primary text-primary-foreground",
        className,
      )}
    >
      {children}
    </span>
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

/** A dashed divider across a card. */
export function TearLine({ className }: { className?: string }) {
  return <div aria-hidden className={cn("mx-4 border-t border-dashed border-border", className)} />;
}
