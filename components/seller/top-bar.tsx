"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, Menu, MessageSquareText, Settings } from "lucide-react";
import { useTransition } from "react";
import { toast } from "@/components/notice";
import { logOut as endSession } from "@/app/actions";
import { Wordmark } from "@/components/catalogue";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/** The pages and photos the service worker kept for a weak signal: the next person on this phone must not see them. */
async function forgetSavedPages() {
  if (!("caches" in window)) return;
  const names = (await caches.keys()).filter((name) => name.endsWith("-pages") || name.endsWith("-media"));
  await Promise.all(names.map((name) => caches.delete(name)));
}

/** Says which page it was opened from. Apart from the bar, so the bar itself can be prerendered. */
function FeedbackItem() {
  const path = usePathname();
  return (
    <DropdownMenuLinkItem render={<Link href={`/feedback?from=${encodeURIComponent(path)}`} />}>
      <MessageSquareText /> Send feedback
    </DropdownMenuLinkItem>
  );
}

/**
 * The bar across the top of every seller screen. It stays put while the page scrolls: the
 * Katalog mark on the left, a menu on the right. The shop's picture is on the profile, so
 * it is not repeated here. GATE: IDEA-WP-22-17
 */
export function SellerTopBar({ shopPath }: { shopPath?: string }) {
  const [leaving, start] = useTransition();

  function logOut() {
    start(async () => {
      try {
        await endSession();
      } catch {
        return void toast.error("Couldn’t log out");
      }
      await forgetSavedPages().catch(() => {}); // logged out either way
      // A full page load, not a router move: the router keeps old screens in memory,
      // so the sign-in form would come back with the email and password still in it.
      window.location.replace("/sign-in");
    });
  }

  return (
    <header className="sticky top-0 z-30 bg-white pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-3 px-4 sm:px-5 md:px-8">
        <Link href="/" aria-label="Katalog home">
          <Wordmark />
        </Link>
        <div className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Menu"
            title="Menu"
            className="group/chip -mr-[3px] grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="ink-line grid size-[38px] place-items-center rounded-full bg-card text-ink transition-transform group-hover/chip:bg-secondary group-active/chip:scale-90">
              <Menu aria-hidden className="size-5" strokeWidth={2.2} />
            </span>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-48">
            <DropdownMenuLinkItem render={<Link href="/settings" />}>
              <Settings /> Shop settings
            </DropdownMenuLinkItem>
            {shopPath && (
              <DropdownMenuLinkItem href={shopPath} target="_blank" rel="noopener">
                <ExternalLink /> View shop
              </DropdownMenuLinkItem>
            )}
            <FeedbackItem />
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-stamp" disabled={leaving} onClick={logOut}>
              <LogOut className="text-stamp" /> Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
