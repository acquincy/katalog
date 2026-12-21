"use client";

import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { PriceTag, Stamp } from "@/components/catalogue";
import { ProductImage } from "@/components/product-image";
import { isSoldOut, percentOff, priceLabel, productPath, totalStock, wasPrice } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { flyToCart } from "@/lib/fly-to-cart";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * One product in the shop's grid: a square photo with its badges, the name and
 * the price. Products with no sizes or colours get a quick-add button on the
 * photo; the rest open the product to choose.
 */
export function ProductCard({
  shop,
  product,
  priority,
  fresh,
}: {
  shop: Pick<Shop, "slug">;
  product: Product;
  priority?: boolean;
  /** added in the last few days */
  fresh?: boolean;
}) {
  const cart = useCart(shop.slug);
  const photo = useRef<HTMLDivElement>(null);
  const [justAdded, setJustAdded] = useState(false);

  const soldOut = isSoldOut(product);
  const off = percentOff(product);
  const quick = product.variants.length === 0 && !soldOut;
  const inCart = cart.lines.find((l) => l.product_id === product.id && l.variant_id === null)?.qty ?? 0;
  const stock = totalStock(product);
  const full = stock !== null && inCart >= stock;
  const href = productPath(shop, product);

  function quickAdd(e: React.MouseEvent) {
    e.preventDefault();
    if (full) return;
    flyToCart(1, photo.current?.querySelector<HTMLElement>("img, div") ?? null);
    cart.add(product.id, null, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <div className="group relative">
    <Link href={href} className="block outline-none">
      <div
        ref={photo}
        className="relative overflow-hidden rounded-2xl bg-muted ring-1 ring-foreground/5 group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
      >
        <ProductImage
          image={product.images[0]}
          name={product.name}
          priority={priority}
          className={cn(
            "aspect-square w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]",
            soldOut && "opacity-60 grayscale",
          )}
        />
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {soldOut ? (
            <Stamp tone="dark">Sold out</Stamp>
          ) : (
            <>
              {off !== null && <Stamp>-{off}%</Stamp>}
              {fresh && off === null && <Stamp tone="brand">New</Stamp>}
            </>
          )}
        </div>
        {product.images.length > 1 && (
          <span className="absolute bottom-2 left-2 rounded-lg bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            1/{product.images.length}
          </span>
        )}
      </div>
      <div className="px-0.5 pt-2.5">
        <p className="line-clamp-2 text-[0.9rem] leading-snug font-medium text-foreground/90">{product.name}</p>
        <PriceTag was={wasPrice(product)} className="mt-1">
          {priceLabel(product)}
        </PriceTag>

      </div>
    </Link>
    {/* Outside the link (no button inside a link), laid over the photo's corner. */}
    {quick && (
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <button
            type="button"
            onClick={quickAdd}
            disabled={full}
            aria-label={full ? `All ${product.name} are in your cart` : `Add ${product.name} to cart`}
            className={cn(
              "pointer-events-auto absolute right-2 bottom-2 grid size-10 place-items-center rounded-full bg-ink-sheen text-white ring-1 ring-white/15 transition-all active:scale-90 disabled:opacity-60",
              justAdded && "bg-success text-white",
            )}
          >
            {justAdded ? <Check className="size-5" strokeWidth={2.6} /> : <Plus className="size-5" strokeWidth={2.6} />}
          </button>
      </div>
    )}
    </div>
  );
}
