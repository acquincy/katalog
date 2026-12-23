"use client";

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useRef } from "react";
import { ProductImage } from "@/components/product-image";
import { titleClass } from "@/components/product-list";
import { isSoldOut, priceLabel, productPath, totalStock } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { flyToCart } from "@/lib/fly-to-cart";
import type { ProductView } from "@/lib/product-view";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * One product in the shop: its photo, plain, with the name and price beneath and a short
 * line of the description. A round violet button in the photo's corner adds it to the
 * cart (it turns into an ink tick once it is in); a product that comes in sizes opens its
 * page to choose instead. No discount or "New" tags, no crossed-out prices.
 * In the List view the same things sit in one row. GATE: IDEA-WP-22-5, IDEA-WP-22-12, IDEA-WP-22-16
 */
export function ProductCard({
  shop,
  product,
  view = "swipe",
  priority,
}: {
  shop: Pick<Shop, "slug">;
  product: Product;
  view?: ProductView;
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
    "grid size-11 place-items-center rounded-full text-white transition-transform group-active/chip:scale-90",
    inCart > 0 ? "bg-ink" : "bg-primary",
  );
  const icon = inCart > 0 ? <Check className="size-5" strokeWidth={2.8} /> : <Plus className="size-5" strokeWidth={2.4} />;
  const corner = cn(
    view !== "list" && "absolute right-2.5 bottom-2.5",
    "group/chip grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
  );

  const picture = (
    <Link
      href={href}
      aria-label={product.name}
      className="absolute inset-0 block overflow-hidden rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <ProductImage
        image={product.images[0]}
        name={product.name}
        priority={priority}
        className={cn("size-full", soldOut && "opacity-60 grayscale")}
      />
    </Link>
  );
  const add = hasOptions ? (
    // it has options: the button opens the product to choose one
    <Link href={href} aria-label={`Choose an option for ${product.name}`} className={corner}>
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
  );

  if (view === "list") {
    return (
      <div className="ink-line flex h-full items-center gap-3 rounded-[18px] bg-card p-2 pr-3">
        <div ref={photo} className="relative size-[84px] shrink-0 rounded-[14px] bg-grape md:size-24">
          {picture}
        </div>
        <Link href={href} tabIndex={-1} aria-hidden className="flex min-w-0 flex-1 flex-col gap-0.5 outline-none">
          <span className="truncate text-base leading-snug font-bold">{product.name}</span>
          {description && <span className="truncate text-sm text-muted-foreground">{description}</span>}
          <span className="text-[15px] font-bold tabular-nums">{priceLabel(product)}</span>
        </Link>
        {soldOut ? (
          <span className="flex h-7 shrink-0 items-center rounded-full bg-ink px-2.5 text-xs font-semibold text-white">Sold out</span>
        ) : (
          add
        )}
      </div>
    );
  }

  return (
    <div className={cn("flex h-full flex-col", view === "grid" ? "gap-2 md:gap-3" : "gap-3")}>
      <div ref={photo} className={cn("relative aspect-4/5 rounded-[14px] bg-grape", view === "large" && "md:aspect-square")}>
        {picture}
        {product.images.length > 1 && (
          <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
            1/{product.images.length}
          </span>
        )}
        {soldOut ? (
          <span className="pointer-events-none absolute bottom-3 left-3 flex h-8 items-center rounded-full bg-ink px-3.5 text-sm font-semibold text-white">
            Sold out
          </span>
        ) : (
          add
        )}
      </div>

      <Link href={href} tabIndex={-1} aria-hidden className="flex min-w-0 flex-col gap-0.5 outline-none">
        <span className={titleClass(view)}>
          <span className="max-w-full truncate">{product.name}</span>
          <span className="shrink-0 tabular-nums">{priceLabel(product)}</span>
        </span>
        <span className={cn("truncate text-[15px] text-muted-foreground", view === "grid" && "hidden md:block")}>{description}</span>
      </Link>
    </div>
  );
}
