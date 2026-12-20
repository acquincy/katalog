"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, ExternalLink, LogOut, Settings } from "lucide-react";
import { useTransition } from "react";
import { toast } from "@/components/notice";
import { endDemoSession } from "@/app/actions";
import { Wordmark } from "@/components/catalogue";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ShopAvatar } from "@/components/shop-avatar";
import { formatPhone } from "@/lib/phone";

/** What the bar needs to know about the seller's shop. */
export type ProfileShop = { name: string; slug: string; phone: string; logo: string | null };

function Avatar({ shop, className }: { shop: ProfileShop; className?: string }) {
  return <ShopAvatar shop={shop} className={`text-sm ${className ?? ""}`} />;
}

/**
 * The bar across the top of every seller screen. It stays put while the page
 * scrolls: the Katalog mark on the left, the seller's profile on the right.
 * Sign-in is a walk-through for now (IDEA-WP-22-3), so the profile is the shop itself.
 */
export function SellerTopBar({ shop }: { shop?: ProfileShop }) {
  const router = useRouter();
  const [leaving, start] = useTransition();

  function logOut() {
    start(async () => {
      await endDemoSession();
      router.replace("/sign-in");
      toast("Logged out");
    });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-5 md:px-8">
        <Link href="/" aria-label="Katalog home">
          <Wordmark />
        </Link>
        <div className="flex-1" />
        {shop ? (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`${shop.name} profile`}
              className="flex h-11 items-center gap-2 rounded-full outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 md:bg-card md:py-1 md:pr-3 md:pl-1 md:ring-1 md:ring-foreground/10"
            >
              <Avatar shop={shop} className="size-10 text-sm md:size-9" />
              <span className="hidden max-w-40 truncate text-sm font-semibold md:block">{shop.name}</span>
              <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <div className="flex items-center gap-3 px-3 pt-2 pb-2.5">
                <Avatar shop={shop} className="size-11" />
                <div className="min-w-0">
                  <p className="truncate text-lg leading-tight font-extrabold">{shop.name}</p>
                  <p className="truncate text-xs font-semibold tracking-wide text-muted-foreground">{formatPhone(shop.phone)}</p>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuLinkItem render={<Link href="/settings" />}>
                <Settings /> Shop settings
              </DropdownMenuLinkItem>
              <DropdownMenuLinkItem href={`/s/${shop.slug}`} target="_blank" rel="noopener">
                <ExternalLink /> See my shop
              </DropdownMenuLinkItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-stamp" disabled={leaving} onClick={logOut}>
                <LogOut className="text-stamp" /> Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span aria-hidden className="size-10 animate-pulse rounded-full bg-muted" />
        )}
      </div>
    </header>
  );
}
