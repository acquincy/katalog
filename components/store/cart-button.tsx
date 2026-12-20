"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { CART_TARGET_ID, FLY_EVENT, LAND_EVENT, type FlyDetail } from "@/lib/fly-to-cart";
import { cn } from "@/lib/utils";

/**
 * The cart in the shop's header. Products fly into it (lib/fly-to-cart.ts);
 * its number counts what has landed, then it gives a little wobble.
 */
export function CartButton({ slug, className }: { slug: string; className?: string }) {
  const { count } = useCart(slug);
  // What is still in the air: already in the cart, not yet shown on the badge.
  const [inFlight, setInFlight] = useState(0);
  const [bump, setBump] = useState(0);

  useEffect(() => {
    const fly = (e: Event) => setInFlight((n) => n + (e as CustomEvent<FlyDetail>).detail.qty);
    const land = (e: Event) => {
      setInFlight((n) => Math.max(0, n - (e as CustomEvent<FlyDetail>).detail.qty));
      setBump((b) => b + 1);
    };
    window.addEventListener(FLY_EVENT, fly);
    window.addEventListener(LAND_EVENT, land);
    return () => {
      window.removeEventListener(FLY_EVENT, fly);
      window.removeEventListener(LAND_EVENT, land);
    };
  }, []);

  const shown = Math.max(0, count - inFlight);

  return (
    <Link
      id={CART_TARGET_ID}
      href={`/s/${slug}/cart`}
      aria-label={shown > 0 ? `Cart, ${shown} ${shown === 1 ? "item" : "items"}` : "Cart, empty"}
      className={cn(
        "relative grid size-11 shrink-0 place-items-center rounded-full bg-ink-sheen text-white outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
        className,
      )}
    >
      {/* key={bump} replays the wobble each time something lands */}
      <span key={`bump-${bump}`} className={cn("block", bump > 0 && "animate-cart-bump")}>
        <ShoppingBag className="size-5" strokeWidth={2.2} />
      </span>
      {shown > 0 && (
        <span
          key={`count-${shown}`}
          className="absolute -top-1 -right-1 grid h-5 min-w-5 animate-badge-pop place-items-center rounded-full bg-stamp px-1 text-[11px] font-bold text-white tabular-nums ring-2 ring-background"
        >
          {shown > 99 ? "99+" : shown}
        </span>
      )}
    </Link>
  );
}
