import Link from "next/link";
import { BackLink } from "@/components/back-link";
import { LogoMark } from "@/components/catalogue";
import { ReachLink } from "@/components/count-step";
import { ShutShop } from "@/components/shutter";
import { Signboard, SignName } from "@/components/signboard";
import { ChatIcon } from "@/components/sticker";
import { CartButton } from "@/components/store/cart-button";
import { shopPath } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import type { PublicShop } from "@/lib/types";

/** The frame around every page a customer sees. */
export function ShopTheme({ children }: { shop: PublicShop; children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col overflow-x-clip bg-background">{children}</div>;
}

/**
 * The bar across the top of every shop page: Katalog (or a title, on the cart), one tap
 * to chat, and the cart. It is a shade lighter than the roof's pole, and on the shop's own page
 * the roof hangs from it. The shop's name is on its sign, not here, and this is the only
 * chat button. GATE: IDEA-WP-22-5, IDEA-WP-22-14
 */
export function StoreBar({
  shop,
  back,
  title,
  cart = true,
  chatText,
}: {
  shop: PublicShop;
  back?: string | false;
  /** said in place of Katalog, e.g. "Cart" */
  title?: string;
  /** the cart button; left off on the cart page itself */
  cart?: boolean;
  /** what the chat opens with; a general question by default */
  chatText?: string;
}) {
  const showBack = back !== false;
  return (
    <header className="pt-safe sticky top-0 z-30 bg-[#7350ec] text-white shadow-[0_1.5px_0_var(--ink)]">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-2 px-4 sm:px-5 md:px-8">
        {showBack && <BackLink href={back || shopPath(shop)} className="mr-0 focus-visible:ring-white" />}
        {title ? (
          <span className="mr-auto min-w-0 truncate font-heading text-base font-bold tracking-[-0.03em]">{title}</span>
        ) : (
          <Link
            href={shopPath(shop)}
            aria-label={`Katalog, ${shop.name}`}
            className="mr-auto flex h-11 min-w-0 items-center gap-2.5 rounded-md font-heading text-[calc(1rem/var(--tz,1))] font-bold tracking-[-0.02em] outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <LogoMark tone="black" className="size-[2.1rem]" />
            {/* with no room for the whole name beside the buttons, it wraps out of sight and the mark stands alone */}
            <span className="flex h-6 min-w-0 flex-wrap overflow-hidden leading-6">
              <span aria-hidden className="h-6 w-px" />
              <span>Katalog</span>
            </span>
          </Link>
        )}
        <ReachLink
          slug={shop.slug}
          href={whatsappLink(shop.phone, chatText ?? `Hi ${shop.name}, I have a question.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat with ${shop.name} on WhatsApp`}
          className="ink-line inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white pr-[18px] pl-[15px] text-[15px] font-bold text-ink outline-none transition-transform hover:bg-secondary focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#7350ec] active:scale-95"
        >
          <ChatIcon />
          Chat
        </ReachLink>
        {cart && <CartButton slug={shop.slug} className="-mr-1 focus-visible:ring-white" />}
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
    <div className="w-full flex-1 overflow-x-clip" aria-busy="true" aria-label="Loading">
      <div className="h-[60px] bg-[#7350ec]" />
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-5 md:px-8">
        <ShutShop busy />
        <div className="mt-6 h-10 w-[148px] animate-pulse rounded-full bg-muted" />
        <div className="mt-3 flex gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 w-20 animate-pulse rounded-full bg-muted" />
          ))}
        </div>
        <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-x-6">
          {[0, 1].map((i) => (
            <div key={i} className="aspect-4/5 animate-pulse rounded-[14px] bg-muted md:aspect-square" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ShopMissing() {
  return (
    <main className="flex w-full flex-1 flex-col items-center overflow-x-clip px-6 pb-20 text-center">
      {/* the shutter is down, with a sign hung on it */}
      <ShutShop>
        <Signboard size="sm" rods className="max-w-60">
          <SignName>Closed</SignName>
        </Signboard>
      </ShutShop>
      <h1 className="mt-7 text-xl leading-tight font-extrabold tracking-[-0.03em]">This shop is not available</h1>
      <p className="mt-2 text-sm text-muted-foreground">The link may have changed. Ask the seller for their latest link.</p>
    </main>
  );
}
