import Link from "next/link";
import { ChevronLeft, MessageCircle } from "lucide-react";
import { Wordmark } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { shopPath } from "@/lib/catalog";
import { whatsappLink } from "@/lib/phone";
import type { Shop } from "@/lib/types";

/** The frame around every page a customer sees. */
export function ShopTheme({ children }: { shop: Shop; children: React.ReactNode }) {
  return <div className="flex flex-1 flex-col">{children}</div>;
}

/** The slim bar on the inner shop pages: back to the shop, and one tap to chat. */
export function StoreBar({ shop, back, title }: { shop: Shop; back?: string; title?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-2">
        <Link
          href={back ?? shopPath(shop)}
          aria-label="Back"
          className="grid size-11 place-items-center rounded-xl hover:bg-muted"
        >
          <ChevronLeft className="size-6" />
        </Link>
        <Link href={shopPath(shop)} className="flex min-w-0 flex-1 items-center gap-2">
          <ShopAvatar shop={shop} className="size-8 text-xs" />
          <span className="truncate font-heading text-lg font-bold">{title ?? shop.name}</span>
        </Link>
        <a
          href={whatsappLink(shop.phone, `Hi ${shop.name}, I have a question.`)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chat with ${shop.name} on WhatsApp`}
          className="grid size-11 place-items-center rounded-xl text-whatsapp hover:bg-muted"
        >
          <MessageCircle className="size-6" />
        </a>
      </div>
    </header>
  );
}

export function PoweredBy() {
  return (
    <p className="flex items-center justify-center gap-2 py-8 text-xs text-muted-foreground">
      Made with <Wordmark className="text-sm text-foreground" />
    </p>
  );
}

export function StoreSkeleton() {
  return (
    <div className="mx-auto w-full max-w-5xl p-4" aria-busy="true" aria-label="Loading">
      <div className="h-44 animate-pulse rounded-2xl bg-muted" />
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    </div>
  );
}

export function ShopMissing() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <h1 className="text-2xl font-bold">This shop is not available</h1>
      <p className="mt-2 text-muted-foreground">
        The link may have changed. Ask the seller for their latest link.
      </p>
    </main>
  );
}
