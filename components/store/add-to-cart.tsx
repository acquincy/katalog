"use client";

import { Minus, Plus } from "lucide-react";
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
        <section className="mt-4">
          <h2 className="mb-2 text-sm font-semibold">Choose one</h2>
          <div className="flex flex-wrap gap-1.5">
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
                    // Sticker: pills with the ink outline; the picked one is ink
                    "relative h-10 min-w-12 rounded-full px-3.5 text-sm font-bold outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95",
                    selected ? "bg-ink text-white" : "ink-line bg-card text-ink",
                    !selected && !gone && "hover:bg-secondary",
                    gone && "text-muted-foreground line-through opacity-50 shadow-[inset_0_0_0_1.5px_var(--muted-foreground)] active:scale-100",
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

      {/* how many, on its own row above the button */}
      {!soldOut && (
        <section className="mt-5">
          <h2 className="mb-2 text-sm font-semibold">How many</h2>
          <div className="ink-line inline-flex h-11 items-center rounded-full bg-card">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              aria-label="One fewer"
              className="grid h-11 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <Minus className="size-4" strokeWidth={2.6} />
            </button>
            <QtyNumber
              value={qty}
              max={left}
              onChange={setQty}
              maxMessage={maxMessage}
              className="h-8 w-7 text-[15px]"
            />
            <button
              type="button"
              onClick={() => setQty((q) => Math.min(left, q + 1))}
              disabled={qty >= left}
              aria-label="One more"
              className="grid h-11 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              <Plus className="size-4" strokeWidth={2.6} />
            </button>
          </div>
        </section>
      )}

      {/* Buying stays under the thumb on a phone, and sits in place on wider screens. */}
      <div className="thumb-bar fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-ink bg-background pb-safe md:static md:mt-5 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto flex max-w-3xl px-4 pt-3 md:px-0 md:pt-0">
          <Button size="touch" className="min-w-0 flex-1 px-4" onClick={add} disabled={soldOut || (!needsChoice && left === 0)}>
            {soldOut
              ? "Sold out"
              : !needsChoice && left === 0
                ? "All in your cart"
                : needsChoice
                  ? "Add to cart"
                  : `Add to cart · ${formatNaira(unit * qty)}`}
          </Button>
        </div>
      </div>
    </>
  );
}
