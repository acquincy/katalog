"use client";

import { Minus, Plus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
      ? "You can add up to 99 at a time."
      : inCart > 0
        ? `Only ${left} more available. You already have ${inCart} in your cart.`
        : `Only ${stock} of this item available.`;

  function add() {
    if (needsChoice) {
      toast.info("Pick an option first");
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
        <section className="mt-5">
          <h2 className="mb-2 font-sans text-sm font-semibold tracking-normal">Choose one</h2>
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
                    "min-h-11 rounded-xl border bg-card px-4 py-2 text-sm font-medium",
                    selected && "border-primary bg-primary text-primary-foreground",
                    gone && "text-muted-foreground line-through opacity-60",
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

      {/* Buying stays under the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur pb-safe">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 pt-3">
          <div className="flex items-center rounded-xl border bg-card">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="One fewer"
              className="grid size-12 place-items-center disabled:opacity-40"
            >
              <Minus className="size-5" />
            </button>
            <QtyNumber
              value={qty}
              max={left}
              onChange={setQty}
              maxMessage={maxMessage}
              className="size-10 font-heading text-lg"
            />
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(left, q + 1))}
              disabled={qty >= left}
              aria-label="One more"
              className="grid size-12 place-items-center disabled:opacity-40"
            >
              <Plus className="size-5" />
            </button>
          </div>
          <Button size="touch" className="flex-1" onClick={add} disabled={soldOut || (!needsChoice && left === 0)}>
            {soldOut ? (
              "Sold out"
            ) : !needsChoice && left === 0 ? (
              "All in your cart"
            ) : (
              <>
                <ShoppingBag /> Add · {formatNaira(unit * qty)}
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
