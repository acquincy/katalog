import { cn } from "@/lib/utils";

/**
 * The pieces that make Katalog look like a catalogue rather than a generic
 * dashboard: the cover, the swing price tag, the rubber stamp, item numbers
 * and the tear line. All plain markup, usable from server or client components.
 */

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-heading text-xl font-bold tracking-tight", className)}>
      <span aria-hidden className="tag-shape relative inline-block h-4 w-6 rounded-r-[3px] bg-tag [--tag-notch:7px]">
        <span className="absolute top-1/2 left-[7px] size-1 -translate-y-1/2 rounded-full bg-background" />
      </span>
      Katalog
    </span>
  );
}

/** The front of a shop's catalogue, in the colour the seller picked. */
export function CatalogueCover({
  kicker = "Catalogue",
  meta,
  name,
  tagline,
  heading = "h2",
  dim,
  avatar,
  className,
  children,
}: {
  /** the small label above the name; pass null to leave it out */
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
        "relative isolate overflow-hidden rounded-2xl bg-jacket text-jacket-foreground shadow-lg shadow-foreground/15 transition-colors duration-300",
        className,
      )}
    >
      <div aria-hidden className="cover-pattern absolute inset-0 -z-10 opacity-15" />
      {/* the spine, with its stitching */}
      <div aria-hidden className="absolute inset-y-0 left-0 w-3.5 border-r border-dashed border-current/35 bg-black/15" />
      <div className="py-5 pr-5 pl-8">
        {(kicker || meta) && (
          <div className="mb-2.5 flex items-center justify-between gap-3 font-mono text-[11px] tracking-[0.18em] uppercase opacity-80">
            <span>{kicker}</span>
            {meta && <span>{meta}</span>}
          </div>
        )}
        <div className="flex items-center gap-3.5">
          {avatar}
          <Heading
            className={cn(
              "min-w-0 font-heading text-[2rem] leading-[1.02] font-bold tracking-tight text-balance break-words",
              dim && "opacity-45",
            )}
          >
            {name}
          </Heading>
        </div>
        {tagline && <p className="mt-2 text-sm leading-snug opacity-85">{tagline}</p>}
        {children && <div className="mt-4">{children}</div>}
      </div>
    </section>
  );
}

/** A marigold swing tag. Prices always wear one. */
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
        "tag-shape relative inline-flex shrink-0 items-center rounded-r-md bg-tag font-heading font-bold whitespace-nowrap text-tag-foreground tabular-nums",
        size === "sm" && "h-6 pr-2 pl-[18px] text-sm [--tag-notch:8px]",
        size === "md" && "h-8 pr-2.5 pl-[22px] text-[1.05rem]",
        size === "lg" && "h-12 pr-4 pl-9 text-[1.7rem] [--tag-notch:15px]",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-1/2 -translate-y-1/2 rounded-full bg-background",
          size === "sm" && "left-2 size-1",
          size === "md" && "left-2.5 size-1.5",
          size === "lg" && "left-4 size-2",
        )}
      />
      {children}
    </span>
  );
}

/** A rubber stamp, pressed on at a slight angle. */
export function Stamp({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-block -rotate-6 rounded-md border-2 border-stamp bg-card/90 px-2 py-0.5 font-mono text-[11px] leading-4 font-bold tracking-[0.14em] whitespace-nowrap text-stamp uppercase",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** "No. 07" - the product's place in the catalogue, from its code (P7). */
export function ItemNo({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("font-mono text-[11px] tracking-wider text-muted-foreground uppercase", className)}>
      No. {code.replace(/^P/i, "").padStart(2, "0")}
    </span>
  );
}

/** A perforation across a card, with the two punched notches at its ends. */
export function TearLine({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative h-px", className)}>
      <div className="absolute inset-x-3 top-0 border-t-2 border-dotted border-border" />
      <span className="absolute top-1/2 -left-2 size-4 -translate-y-1/2 rounded-full bg-background shadow-[inset_-1px_0_0_0_var(--border)]" />
      <span className="absolute top-1/2 -right-2 size-4 -translate-y-1/2 rounded-full bg-background shadow-[inset_1px_0_0_0_var(--border)]" />
    </div>
  );
}
