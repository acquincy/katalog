import { SOCIAL_GLYPHS, type GlyphPath, type SocialApp } from "@/lib/social-glyphs";
import { cn } from "@/lib/utils";

/**
 * The pieces of the "Sticker" look that more than one screen shares: the K's
 * burst, sticker pills and the app glyphs. Plain markup, usable from
 * server or client components. GATE: IDEA-WP-22-5
 */

/** The K badge's burst on a 120 x 120 grid. */
export const BURST =
  "118,60 104.4,71.9 110.2,89 92.5,92.5 89,110.2 71.9,104.4 60,118 48.1,104.4 31,110.2 27.5,92.5 9.8,89 15.6,71.9 2,60 15.6,48.1 9.8,31 27.5,27.5 31,9.8 48.1,15.6 60,2 71.9,15.6 89,9.8 92.5,27.5 110.2,31 104.4,48.1";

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

/* The apps a shop is shared to. The drawings live in lib/social-glyphs.ts. */

export function SocialGlyph({ app, className }: IconProps & { app: SocialApp }) {
  const paths: GlyphPath[] = SOCIAL_GLYPHS[app];
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={cn("shrink-0", className)}>
      {paths.map(({ d, stroke }) => (
        <path
          key={`${d}${stroke ?? ""}`}
          d={d}
          fill={stroke ? "none" : "currentColor"}
          stroke={stroke ? "currentColor" : undefined}
          strokeWidth={stroke}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}

export const WhatsAppGlyph = (props: IconProps) => <SocialGlyph app="whatsapp" {...props} />;
export const InstagramGlyph = (props: IconProps) => <SocialGlyph app="instagram" {...props} />;
export const TikTokGlyph = (props: IconProps) => <SocialGlyph app="tiktok" {...props} />;
export const FacebookGlyph = (props: IconProps) => <SocialGlyph app="facebook" {...props} />;
export const XGlyph = (props: IconProps) => <SocialGlyph app="x" {...props} />;
export const TelegramGlyph = (props: IconProps) => <SocialGlyph app="telegram" {...props} />;
