"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { TrolleyIcon } from "@/components/sticker";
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
        // an ink circle with a trolley inside a 44px tap area; the count rides its corner in lavender
        "group/chip relative grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <span className="grid size-9 place-items-center rounded-full bg-ink text-white transition-transform group-active/chip:scale-90">
        {/* key={bump} replays the wobble each time something lands */}
        <span key={`bump-${bump}`} className={cn("block", bump > 0 && "animate-cart-bump")}>
          <TrolleyIcon className="size-[18px]" />
        </span>
      </span>
      {shown > 0 && (
        <span
          key={`count-${shown}`}
          className="ink-line absolute top-0 right-0 grid h-[18px] min-w-[18px] animate-badge-pop place-items-center rounded-full bg-lavender px-1 text-[10px] font-bold text-ink tabular-nums"
        >
          {shown > 99 ? "99+" : shown}
        </span>
      )}
    </Link>
  );
}
