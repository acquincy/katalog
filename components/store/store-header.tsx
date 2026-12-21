import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { LogoMark } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { ChatIcon, StoreIcon } from "@/components/sticker";
import { CartButton } from "@/components/store/cart-button";
import { shopPath } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import type { Shop } from "@/lib/types";

/** The frame around every page a customer sees. */
export function ShopTheme({ children }: { shop: Shop; children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col bg-background">{children}</div>;
}

/**
 * The bar across the top of every shop page: the shop (or a back button and a
 * title on inner pages), one tap to chat, and the cart. An ink line closes it.
 * The chat button is lavender, the cart ink: no green anywhere (IDEA-WP-22-5).
 */
export function StoreBar({
  shop,
  back,
  title,
  cart = true,
  chatText,
}: {
  shop: Shop;
  back?: string | false;
  title?: string;
  /** the cart button; left off on the cart page itself */
  cart?: boolean;
  /** what the chat opens with; a general question by default */
  chatText?: string;
}) {
  const showBack = back !== false;
  return (
    <header className="pt-safe sticky top-0 z-30 border-b-[1.5px] border-ink bg-background">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-1 px-4 sm:px-5 md:px-8">
        {showBack && (
          <Link
            href={back || shopPath(shop)}
            aria-label="Back"
            className="-ml-2.5 grid size-11 shrink-0 place-items-center rounded-full outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="size-6" strokeWidth={2.4} />
          </Link>
        )}
        <Link href={shopPath(shop)} className="mr-auto flex min-w-0 items-center gap-2.5 outline-none">
          {!showBack && <ShopAvatar shop={shop} className="size-9 text-xs" />}
          <span className="truncate font-heading text-base font-bold tracking-[-0.03em]">{title ?? shop.name}</span>
        </Link>
        <a
          href={whatsappLink(shop.phone, chatText ?? `Hi ${shop.name}, I have a question.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat with ${shop.name} on WhatsApp`}
          className="group/chip -mr-1 grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="ink-line grid size-9 place-items-center rounded-full bg-lavender text-ink transition-transform group-active/chip:scale-90">
            <ChatIcon />
          </span>
        </a>
        {cart && <CartButton slug={shop.slug} className="-mr-1" />}
      </div>
    </header>
  );
}

export function PoweredBy() {
  return (
    <Link
      href="/sign-up"
      className="mx-auto flex w-fit items-center justify-center gap-2 rounded-full px-4 py-8 text-[13px] text-muted-foreground outline-none"
    >
      Made with
      <span className="inline-flex items-center gap-1.5 font-heading text-sm font-bold tracking-[-0.02em] text-foreground">
        <LogoMark className="size-[22px]" />
        Katalog
      </span>
    </Link>
  );
}

export function StoreSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-5" aria-busy="true" aria-label="Loading">
      <div className="h-[60px]" />
      <div className="h-52 animate-pulse rounded-xl bg-muted" />
      <div className="mt-4 h-11 animate-pulse rounded-full bg-muted" />
      <div className="mt-3 flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 w-20 animate-pulse rounded-full bg-muted" />
        ))}
      </div>
      <div className="mt-4 flex gap-3.5 overflow-hidden">
        {[0, 1].map((i) => (
          <div key={i} className="aspect-[262/470] w-[262px] shrink-0 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function ShopMissing() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <span className="ink-line grid size-14 -rotate-3 place-items-center rounded-[10px] bg-lavender text-ink">
        <StoreIcon className="size-6" />
      </span>
      <h1 className="mt-5 text-xl leading-tight font-extrabold tracking-[-0.03em]">This shop is not available</h1>
      <p className="mt-2 text-sm text-muted-foreground">The link may have changed. Ask the seller for their latest link.</p>
    </main>
  );
}
