"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { TearLine } from "@/components/catalogue";
import { TrolleyIcon } from "@/components/sticker";
import { ProductImage } from "@/components/product-image";
import { QtyNumber } from "@/components/store/qty-number";
import { buttonVariants } from "@/components/ui/button";
import { productPath, shopPath } from "@/lib/catalog";
import { useCart } from "@/lib/cart";
import { cartMessage, cartTotal, encodeCart, resolveCart } from "@/lib/cart-link";
import { formatNaira } from "@/lib/money";
import { whatsappLink } from "@/lib/phone";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The customer's cart. There is no checkout and nothing is collected here:
 * one button opens the seller's WhatsApp chat with the list, the total and a
 * link back to this cart. Payment and delivery are agreed in the chat.
 * GATE: IDEA-WP-22-5 - Sticker look: the BUY button is violet (no green), and
 * the explaining note about WhatsApp is gone.
 */
export function CartView({ shop, products, origin }: { shop: Shop; products: Product[]; origin: string }) {
  const cart = useCart(shop.slug);
  const rows = resolveCart(cart.lines, products);
  const gone = cart.lines.length - rows.length;
  const total = cartTotal(rows);
  const overStock = rows.some((r) => r.stock !== null && r.line.qty > r.stock);

  if (rows.length === 0) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <span className="ink-line mx-auto grid size-14 -rotate-3 place-items-center rounded-[10px] bg-lavender text-ink">
          <TrolleyIcon className="size-6" />
        </span>
        <h1 className="mt-5 text-xl leading-tight font-extrabold tracking-[-0.03em]">Your cart is empty</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {gone > 0 ? "The items you picked are no longer available." : "Add something you like and it shows up here."}
        </p>
        <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6 px-7")}>
          Start shopping
        </Link>
      </div>
    );
  }

  const cartUrl = `${origin}/s/${shop.slug}/cart?items=${encodeCart(rows)}`;
  const send = (
    <a
      href={overStock ? undefined : whatsappLink(shop.phone, cartMessage(shop.name, rows, cartUrl))}
      target="_blank"
      rel="noopener noreferrer"
      aria-disabled={overStock}
      className={cn(
        buttonVariants({ size: "touch" }),
        "w-full font-bold tracking-wide",
        overStock && "pointer-events-none opacity-50",
      )}
    >
      BUY
    </a>
  );

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
      <section>
        <div className="mb-3 flex items-center justify-between gap-3 pr-[3px]">
          <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">Your cart ({cart.count})</h1>
          <button
            type="button"
            onClick={() => cart.clear()}
            className="ink-line relative h-9 shrink-0 rounded-full bg-card px-3.5 text-[13px] font-semibold text-ink outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-1 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
          >
            Clear
          </button>
        </div>
        <ul className="flex flex-col gap-3.5 pr-[3px]">
          {rows.map(({ line, product, variant, stock, unit }) => (
            <li
              key={`${line.product_id}:${line.variant_id}`}
              className="sticker flex gap-3 rounded-xl bg-card p-2.5"
            >
              <Link href={productPath(shop, product)} className="shrink-0">
                <ProductImage image={product.images[0]} name={product.name} sizes="thumb" className="aspect-3/4 w-[72px] rounded-lg" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col py-0.5">
                <p className="line-clamp-2 text-[15px] leading-snug font-bold">{product.name}</p>
                <p className="text-[13px] text-muted-foreground">
                  {[variant?.name, line.qty > 1 ? `${line.qty} × ${formatNaira(unit)}` : ""].filter(Boolean).join(" · ")}
                </p>
                <p className="mt-auto pt-1 text-base font-bold tabular-nums">{formatNaira(unit * line.qty)}</p>
                {stock !== null && line.qty > stock && (
                  <p className="text-xs font-semibold text-destructive">
                    {stock === 0 ? "Sold out - please remove" : `Only ${stock} left`}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end justify-between">
                <button
                  type="button"
                  onClick={() => cart.setQty(line.product_id, line.variant_id, 0)}
                  aria-label={`Remove ${product.name}`}
                  className="-mt-1.5 -mr-1.5 grid size-11 place-items-center rounded-full text-ink outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Trash2 className="size-4" strokeWidth={2.2} />
                </button>
                <div className="ink-line flex h-11 items-center rounded-full bg-card">
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty - 1)}
                    aria-label="One fewer"
                    className="grid h-11 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Minus className="size-4" strokeWidth={2.6} />
                  </button>
                  <QtyNumber
                    value={line.qty}
                    max={stock ?? 99}
                    onChange={(qty) => cart.setQty(line.product_id, line.variant_id, qty)}
                    maxMessage={stock === null ? "99 max" : `Only ${stock} left`}
                    className="h-8 w-7 text-[15px]"
                  />
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty + 1)}
                    disabled={stock !== null && line.qty >= stock}
                    aria-label="One more"
                    className="grid h-11 w-10 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                  >
                    <Plus className="size-4" strokeWidth={2.6} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {gone > 0 && (
          <p className="mt-3 text-sm text-muted-foreground">
            {gone === 1 ? "One item is no longer available and was left out." : `${gone} items are no longer available and were left out.`}
          </p>
        )}
      </section>

      {/* Wide screens: the total and the button sit beside the list. */}
      <aside className="sticker mr-[3px] hidden rounded-xl bg-card lg:sticky lg:top-24 lg:block">
        <div className="p-5 pb-4">
          <h2 className="text-base font-extrabold tracking-[-0.03em]">Summary</h2>
          <div className="mt-3 flex justify-between text-sm text-muted-foreground">
            <span>
              {cart.count} {cart.count === 1 ? "item" : "items"}
            </span>
            <span className="tabular-nums">{formatNaira(total)}</span>
          </div>
          <div className="mt-1 flex justify-between text-sm text-muted-foreground">
            <span>Delivery</span>
            <span>Agreed in chat</span>
          </div>
        </div>
        <TearLine />
        <div className="flex items-baseline justify-between px-5 pt-4">
          <span className="text-sm font-semibold">Total</span>
          <span className="font-heading text-2xl font-bold tracking-[-0.03em] tabular-nums">{formatNaira(total)}</span>
        </div>
        <div className="p-5">{send}</div>
      </aside>

      {/* Phone: the same two things, under the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t-[1.5px] border-ink bg-background pb-safe lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-3">
          <div className="shrink-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-heading text-lg leading-tight font-bold tracking-[-0.03em] tabular-nums">{formatNaira(total)}</p>
          </div>
          <div className="min-w-0 flex-1">{send}</div>
        </div>
      </div>
    </div>
  );
}
