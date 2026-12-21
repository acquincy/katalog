import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Wordmark } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { CartButton } from "@/components/store/cart-button";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
import { shopPath } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import type { Shop } from "@/lib/types";

/** The frame around every page a customer sees. */
export function ShopTheme({ children }: { shop: Shop; children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col bg-background">{children}</div>;
}

/**
 * The bar across the top of every shop page: the shop (or a back button and a
 * title on inner pages), one tap to chat, and the cart.
 */
export function StoreBar({ shop, back, title }: { shop: Shop; back?: string | false; title?: string }) {
  const showBack = back !== false;
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-3 sm:px-5">
        {showBack && (
          <Link
            href={back || shopPath(shop)}
            aria-label="Back"
            className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-muted"
          >
            <ChevronLeft className="size-6" />
          </Link>
        )}
        <Link href={shopPath(shop)} className="flex min-w-0 flex-1 items-center gap-2.5">
          <ShopAvatar shop={shop} className="size-9 text-xs ring-1 ring-border" />
          <span className="truncate text-base font-bold tracking-tight sm:text-lg">{title ?? shop.name}</span>
        </Link>
        <a
          href={whatsappLink(shop.phone, `Hi ${shop.name}, I have a question.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat with ${shop.name} on WhatsApp`}
          className="grid size-11 shrink-0 place-items-center rounded-full text-whatsapp hover:bg-muted"
        >
          <WhatsAppIcon className="size-6" />
        </a>
        <CartButton slug={shop.slug} />
      </div>
    </header>
  );
}

export function PoweredBy() {
  return (
    <Link
      href="/sign-up"
      className="mx-auto flex w-fit items-center justify-center gap-2 rounded-lg px-4 py-8 text-xs text-muted-foreground"
    >
      Shop made with <Wordmark tone="black" className="text-sm text-foreground" />
    </Link>
  );
}

export function StoreSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-5" aria-busy="true" aria-label="Loading">
      <div className="h-16" />
      <div className="h-40 animate-pulse rounded-3xl bg-muted" />
      <div className="mt-5 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 w-20 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i}>
            <div className="aspect-square animate-pulse rounded-2xl bg-muted" />
            <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="mt-2 h-4 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShopMissing() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <div className="grid size-16 place-items-center rounded-3xl bg-secondary text-3xl">🛍️</div>
      <h1 className="mt-5 text-2xl font-extrabold">This shop is not available</h1>
      <p className="mt-2 text-muted-foreground">The link may have changed. Ask the seller for their latest link.</p>
    </main>
  );
}
