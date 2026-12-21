"use client";

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useRef } from "react";
import { ProductImage } from "@/components/product-image";
import { isSoldOut, priceLabel, productPath, totalStock } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { flyToCart } from "@/lib/fly-to-cart";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * One product in the shop: a large card with a tall photo, the price riding the
 * photo's bottom edge as a sticker, then the name and a short line of the
 * description. A round violet button in the photo's corner adds it to the cart
 * (it turns into an ink tick once it is in); a product that comes in sizes opens
 * its page to choose instead. No discount or "New" tags, no crossed-out prices.
 * GATE: IDEA-WP-22-5
 */
export function ProductCard({
  shop,
  product,
  priority,
}: {
  shop: Pick<Shop, "slug">;
  product: Product;
  priority?: boolean;
}) {
  const cart = useCart(shop.slug);
  const photo = useRef<HTMLDivElement>(null);

  const soldOut = isSoldOut(product);
  const hasOptions = product.variants.length > 0;
  const inCart = cart.lines.filter((l) => l.product_id === product.id).reduce((sum, l) => sum + l.qty, 0);
  const stock = totalStock(product);
  const full = !hasOptions && stock !== null && inCart >= stock;
  const href = productPath(shop, product);
  const description = product.description.trim();

  function quickAdd() {
    if (full) return;
    flyToCart(1, photo.current?.querySelector<HTMLElement>("img, div") ?? null);
    cart.add(product.id, null, 1);
  }

  const dot = cn(
    "grid size-[34px] place-items-center rounded-full text-white shadow-[inset_0_0_0_1.5px_var(--ink)] transition-transform group-active/chip:scale-90",
    inCart > 0 ? "bg-ink" : "bg-primary",
  );
  const icon = inCart > 0 ? <Check className="size-[18px]" strokeWidth={2.8} /> : <Plus className="size-[18px]" strokeWidth={2.6} />;
  const corner = "group/chip absolute right-[7px] bottom-[5px] grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="sticker flex h-full flex-col rounded-xl bg-card">
      <div ref={photo} className="relative aspect-2/3 rounded-t-xl border-b-[1.5px] border-ink bg-grape">
        <Link
          href={href}
          aria-label={product.name}
          className="absolute inset-0 block overflow-hidden rounded-t-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <ProductImage
            image={product.images[0]}
            name={product.name}
            priority={priority}
            className={cn("size-full", soldOut && "opacity-60 grayscale")}
          />
        </Link>
        {product.images.length > 1 && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
            1/{product.images.length}
          </span>
        )}
        <span className="ink-line pointer-events-none absolute -bottom-[13px] left-3 flex h-7 -rotate-3 items-center rounded-full bg-lavender px-3 text-sm font-bold text-ink tabular-nums">
          {priceLabel(product)}
        </span>
        {soldOut ? (
          <span className="pointer-events-none absolute right-3 -bottom-[13px] flex h-7 rotate-2 items-center rounded-full bg-ink px-[11px] text-[13px] font-semibold text-white">
            Sold out
          </span>
        ) : hasOptions ? (
          // comes in sizes: the button opens the product to choose one
          <Link href={href} aria-label={`Choose a size for ${product.name}`} className={corner}>
            <span className={dot}>{icon}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={quickAdd}
            disabled={full}
            aria-label={
              full
                ? `All ${product.name} are in your cart`
                : inCart > 0
                  ? `Add another ${product.name} to cart, ${inCart} in cart`
                  : `Add ${product.name} to cart`
            }
            className={cn(corner, "disabled:opacity-60")}
          >
            <span className={dot}>{icon}</span>
          </button>
        )}
      </div>

      <Link href={href} tabIndex={-1} aria-hidden className="flex flex-1 flex-col gap-1 px-3.5 pt-[22px] pb-3.5 outline-none">
        <span className="truncate text-[15px] leading-snug font-bold">{product.name}</span>
        <span className="line-clamp-2 min-h-[2.3rem] text-[13px] leading-[1.15rem] break-words text-muted-foreground">
          {description}
        </span>
      </Link>
    </div>
  );
}
