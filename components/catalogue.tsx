import { ShopFront, SignName } from "@/components/signboard";
import { Sticker } from "@/components/sticker";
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
    <span className={cn("inline-flex items-center gap-2.5 font-heading text-[calc(1rem/var(--tz,1))] font-bold tracking-[-0.02em]", className)}>
      <LogoMark className="size-[2.1rem]" tone={tone} />
      Katalog
    </span>
  );
}

/**
 * A shop's front as customers will see it, used as the live preview while a seller sets
 * up or edits their shop: the roof, and the sign with the picture and the name. GATE: IDEA-WP-22-14
 */
export function CatalogueCover({
  name,
  username,
  tagline,
  details,
  dim,
  avatar,
  className,
  foot,
}: {
  name: string;
  username: string;
  tagline?: string;
  /** where the shop is and its number, on one line */
  details?: string;
  /** show the name as a placeholder (nothing typed yet) */
  dim?: boolean;
  /** the shop's profile photo or initials: a ShopAvatar */
  avatar: React.ReactNode;
  className?: string;
  /** what stands under the sign, across the whole front: a shelf, say */
  foot?: React.ReactNode;
}) {
  return (
    <ShopFront boxed foot={foot} className={className} picture={avatar}>
      <SignName dim={dim}>{name}</SignName>
      <p className="max-w-full truncate text-sm font-bold text-lavender">@{username}</p>
      {tagline && <p className="shop-about">{tagline}</p>}
      {details && <p className="mt-1 text-xs font-medium break-words text-[#d9d0ff]">{details}</p>}
    </ShopFront>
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
