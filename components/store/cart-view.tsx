"use client";

import Link from "next/link";
import { Minus, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { TearLine } from "@/components/catalogue";
import { ProductImage } from "@/components/product-image";
import { QtyNumber } from "@/components/store/qty-number";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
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
      <div className="mx-auto max-w-sm py-16 text-center">
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-secondary text-4xl">🛒</div>
        <h1 className="mt-5 text-2xl font-extrabold">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">
          {gone > 0 ? "The items you picked are no longer available." : "Add something you like and it shows up here."}
        </p>
        <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6 rounded-lg px-7")}>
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
        buttonVariants({ variant: "whatsapp", size: "touch" }),
        "h-13 w-full rounded-lg text-base font-bold shadow-soft",
        overStock && "pointer-events-none opacity-50",
      )}
    >
      <WhatsAppIcon className="size-5" /> BUY
    </a>
  );

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-10">
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight">
            Your cart <span className="text-base font-semibold text-muted-foreground">({cart.count})</span>
          </h1>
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
              className="flex gap-3 rounded-3xl bg-card p-3 shadow-soft ring-1 ring-foreground/5"
            >
              <Link href={productPath(shop, product)} className="shrink-0">
                <ProductImage image={product.images[0]} name={product.name} sizes="thumb" className="size-22 rounded-2xl" />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 leading-snug font-medium">{product.name}</p>
                {variant && <p className="text-sm text-muted-foreground">{variant.name}</p>}
                <p className="mt-1 text-base font-extrabold tabular-nums">{formatNaira(unit * line.qty)}</p>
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
                  className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-stamp"
                >
                  <Trash2 className="size-4" />
                </button>
                <div className="flex items-center rounded-lg border bg-background">
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty - 1)}
                    aria-label="One fewer"
                    className="grid size-9 place-items-center rounded-lg"
                  >
                    <Minus className="size-4" />
                  </button>
                  <QtyNumber
                    value={line.qty}
                    max={stock ?? 99}
                    onChange={(qty) => cart.setQty(line.product_id, line.variant_id, qty)}
                    maxMessage={stock === null ? "99 max" : `Only ${stock} left`}
                    className="size-8 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => cart.setQty(line.product_id, line.variant_id, line.qty + 1)}
                    disabled={stock !== null && line.qty >= stock}
                    aria-label="One more"
                    className="grid size-9 place-items-center rounded-lg disabled:opacity-40"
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
        <p className="mt-4 flex gap-2 rounded-2xl bg-muted/70 p-3.5 text-sm text-muted-foreground lg:hidden">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
          WhatsApp opens with your list ready to send. You and {shop.name} agree payment and delivery in the chat.
        </p>
      </section>

      {/* Wide screens: the total and the button sit beside the list. */}
      <aside className="hidden rounded-3xl bg-card shadow-soft ring-1 ring-foreground/5 lg:sticky lg:top-24 lg:block">
        <div className="p-5 pb-4">
          <h2 className="text-lg font-extrabold">Summary</h2>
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
          <span className="text-3xl font-extrabold tracking-tight tabular-nums">{formatNaira(total)}</span>
        </div>
        <TearLine />
        <div className="p-5">
          {send}
          <p className="mt-3 flex gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" />
            WhatsApp opens with your list ready to send. You and {shop.name} agree payment and delivery in the chat.
          </p>
        </div>
      </aside>

      {/* Phone: the same two things, under the thumb. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 shadow-[0_-5px_17px_-10px_oklch(0.3_0.08_287/.08)] backdrop-blur-xl pb-safe lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 pt-3">
          <div className="shrink-0">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="text-2xl leading-tight font-extrabold tracking-tight tabular-nums">{formatNaira(total)}</p>
          </div>
          <div className="min-w-0 flex-1">{send}</div>
        </div>
      </div>
    </div>
  );
}
