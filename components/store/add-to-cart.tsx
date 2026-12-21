"use client";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/notice";
import { QtyNumber } from "@/components/store/qty-number";
import { Button } from "@/components/ui/button";
import { stockOf, variantPrice } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { flyToCart } from "@/lib/fly-to-cart";
import { formatNaira } from "@/lib/money";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export function AddToCart({ slug, product }: { slug: string; product: Product }) {
  const cart = useCart(slug);
  const hasOptions = product.variants.length > 0;
  // Pre-pick the only option, or the first one still in stock.
  const [variantId, setVariantId] = useState<string | null>(() => {
    if (!hasOptions) return null;
    const available = product.variants.filter((v) => v.stock !== 0);
    return available.length === 1 || product.variants.length === 1 ? (available[0]?.id ?? null) : null;
  });
  const [qty, setQty] = useState(1);

  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  const needsChoice = hasOptions && !variant;
  const stock = stockOf(product, variantId);
  const inCart = cart.lines.find((l) => l.product_id === product.id && l.variant_id === variantId)?.qty ?? 0;
  const left = stock === null ? 99 : Math.max(0, stock - inCart);
  const soldOut = !needsChoice && stock === 0;
  const unit = variantPrice(product, variant);
  const maxMessage =
    stock === null
      ? "99 max"
      : inCart > 0
        ? `Only ${left} more left`
        : `Only ${stock} left`;

  function add() {
    if (needsChoice) {
      toast.info("Pick an option");
      return;
    }
    const adding = Math.min(qty, left);
    flyToCart(adding);
    cart.add(product.id, variantId, adding);
    setQty(1);
  }

  return (
    <>
      {hasOptions && (
        <section className="mt-6">
          <h2 className="mb-2.5 flex items-baseline gap-2 text-sm font-bold">
            Choose one
            {variant && <span className="font-medium text-muted-foreground">{variant.name}</span>}
          </h2>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const gone = v.stock === 0;
              const selected = v.id === variantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={gone}
                  aria-pressed={selected}
                  onClick={() => {
                    setVariantId(v.id);
                    setQty(1);
                  }}
                  className={cn(
                    "min-h-11 min-w-14 rounded-lg border-2 border-border bg-card px-4 py-2 text-sm font-semibold transition-colors",
                    selected ? "border-ink bg-ink text-white" : "hover:border-foreground/30",
                    gone && "border-dashed text-muted-foreground line-through opacity-60",
                  )}
                >
                  {v.name}
                  {v.price_kobo !== null && v.price_kobo !== product.price_kobo && (
                    <span className="ml-1.5 opacity-80">{formatNaira(v.price_kobo)}</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Buying stays under the thumb on a phone, and sits in place on wider screens. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 shadow-[0_-5px_17px_-10px_oklch(0.3_0.08_287/.08)] backdrop-blur-xl pb-safe md:static md:mt-6 md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3 md:px-0 md:pt-0">
          <div className="flex items-center rounded-lg border bg-card">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="One fewer"
              className="grid size-12 place-items-center rounded-full disabled:opacity-40"
            >
              <Minus className="size-5" />
            </button>
            <QtyNumber
              value={qty}
              max={left}
              onChange={setQty}
              maxMessage={maxMessage}
              className="size-9 text-lg"
            />
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(left, q + 1))}
              disabled={qty >= left}
              aria-label="One more"
              className="grid size-12 place-items-center rounded-full disabled:opacity-40"
            >
              <Plus className="size-5" />
            </button>
          </div>
          <Button size="touch" variant="ink" className="h-12 flex-1 rounded-lg text-[0.95rem] font-bold" onClick={add} disabled={soldOut || (!needsChoice && left === 0)}>
            {soldOut ? (
              "Sold out"
            ) : !needsChoice && left === 0 ? (
              "All in your cart"
            ) : (
              <>
                <ShoppingBag /> {needsChoice ? "Add to cart" : `Add to cart · ${formatNaira(unit * qty)}`}
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
