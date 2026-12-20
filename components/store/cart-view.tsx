"use client";

import Link from "next/link";
import { MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import { TearLine } from "@/components/catalogue";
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
 */
export function CartView({ shop, products, origin }: { shop: Shop; products: Product[]; origin: string }) {
  const cart = useCart(shop.slug);
  const rows = resolveCart(cart.lines, products);
  const gone = cart.lines.length - rows.length;
  const total = cartTotal(rows);
  const overStock = rows.some((r) => r.stock !== null && r.line.qty > r.stock);

  if (rows.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">
          {gone > 0 ? "The items you picked are no longer available." : "Add something you like and it shows up here."}
        </p>
        <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6")}>
          Back to {shop.name}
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
        buttonVariants({ variant: "whatsapp", size: "touch" }),
        "w-full",
        overStock && "pointer-events-none opacity-50",
      )}
    >
      <MessageCircle /> BUY
    </a>
  );

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">Your cart</h1>
          <button
            type="button"
            onClick={() => cart.clear()}
            className="text-sm font-medium text-muted-foreground underline-offset-4 hover:underline"
          >
            Clear cart
          </button>
        </div>
        <ul className="flex flex-col gap-3">
          {rows.map(({ line, product, variant, stock, unit }) => (
            <li
              key={`${line.product_id}:${line.variant_id}`}
              className="flex gap-3 rounded-2xl bg-card p-3 ring-1 ring-foreground/10"
            >
              <Link href={productPath(shop, product)} className="shrink-0">
                <ProductImage image={product.images[0]} name={product.name} sizes="thumb" className="size-20 rounded-xl" />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 leading-snug font-medium">{product.name}</p>
                {variant && <p className="text-sm text-muted-foreground">{variant.name}</p>}
                <p className="font-heading text-lg font-bold tabular-nums">{formatNaira(unit * line.qty)}</p>
                {stock !== null && line.qty > stock && (
                  <p className="text-xs font-medium text-stamp">
                    {stock === 0 ? "Sold out - please remove" : `Only ${stock} left`}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end justify-between">
                <button
                  type="button"
                  onClick={() => cart.setQty(line.product_id, line.variant_id, 0)}
                  aria-label={`Remove ${product.name}`}
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
                >
                  <Trash2 className="size-4" />
                </button>
                <div className="flex items-center rounded-xl border">
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty - 1)}
                    aria-label="One fewer"
                    className="grid size-9 place-items-center"
                  >
                    <Minus className="size-4" />
                  </button>
                  <QtyNumber
                    value={line.qty}
                    max={stock ?? 99}
                    onChange={(qty) => cart.setQty(line.product_id, line.variant_id, qty)}
                    maxMessage={stock === null ? "You can add up to 99 at a time." : `Only ${stock} of this item available.`}
                    className="size-8 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty + 1)}
                    disabled={stock !== null && line.qty >= stock}
                    aria-label="One more"
                    className="grid size-9 place-items-center disabled:opacity-40"
                  >
                    <Plus className="size-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {gone > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {gone === 1 ? "One item is" : `${gone} items are`} no longer available and was left out.
          </p>
        )}
        <p className="mt-4 text-sm text-muted-foreground lg:hidden">
          WhatsApp opens with your list ready to send. You and {shop.name} agree payment and delivery in the chat.
        </p>
      </section>

      {/* Wide screens: the total and the button sit beside the list. */}
      <aside className="hidden rounded-2xl bg-card ring-1 ring-foreground/10 lg:sticky lg:top-20 lg:block">
        <div className="flex items-baseline justify-between p-4">
          <span className="font-mono text-xs tracking-wider text-muted-foreground uppercase">Total</span>
          <span className="font-heading text-3xl font-bold tabular-nums">{formatNaira(total)}</span>
        </div>
        <TearLine />
        <div className="p-4">
          {send}
          <p className="mt-3 text-sm text-muted-foreground">
            WhatsApp opens with your list ready to send. You and {shop.name} agree payment and delivery in the chat.
          </p>
        </div>
      </aside>

      {/* Phone: the same two things, under the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur pb-safe lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-3">
          <div className="shrink-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="font-heading text-2xl leading-tight font-bold tabular-nums">{formatNaira(total)}</p>
          </div>
          <div className="min-w-0 flex-1">{send}</div>
        </div>
      </div>
    </div>
  );
}
