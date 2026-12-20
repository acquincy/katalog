"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart";
import { CART_TARGET_ID, FLY_EVENT, LAND_EVENT, type FlyDetail } from "@/lib/fly-to-cart";
import { cn } from "@/lib/utils";

/**
 * The cart, stuck to the right edge of every shop page, halfway down. Products
 * fly into it (lib/fly-to-cart.ts); its number counts what has landed.
 */
export function FloatingCart({ slug }: { slug: string }) {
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
      className="fixed top-1/2 right-0 z-50 -translate-y-1/2 rounded-l-2xl bg-primary py-3.5 pr-3 pl-3.5 text-primary-foreground shadow-xl ring-1 shadow-foreground/25 ring-primary-foreground/15 transition-[padding] outline-none hover:pr-4 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {/* key={bump} replays the wobble each time something lands */}
      <span key={bump} className={cn("relative block", bump > 0 && "animate-cart-bump")}>
        <ShoppingBag className="size-6" />
        {shown > 0 && (
          <span
            key={shown}
            className="absolute -top-3 -left-3 grid h-5.5 min-w-5.5 animate-badge-pop place-items-center rounded-full bg-tag px-1 font-heading text-xs font-bold text-tag-foreground tabular-nums ring-2 ring-primary"
          >
            {shown > 99 ? "99+" : shown}
          </span>
        )}
      </span>
    </Link>
  );
}
