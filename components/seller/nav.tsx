"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, Plus, Send, Settings } from "lucide-react";
import { Wordmark } from "@/components/catalogue";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/products", label: "Products", icon: Package },
  { href: "/share", label: "Share", icon: Send },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/") return pathname === "/";
  if (href === "/products") return pathname.startsWith("/products") && pathname !== "/products/new";
  return pathname.startsWith(href);
}

/** The nav without any URL hooks, so it can also be the instant fallback. */
export function SellerNavView({
  pathname,
}: {
  pathname: string | null;
}) {
  const [home, products, share, settings] = ITEMS;
  // Screens with their own bottom action bar (Save) get a flat Add tab,
  // so the raised button never sits on top of that bar.
  const flat = pathname !== null && /^\/products\/.+/.test(pathname);

  const tab = (item: (typeof ITEMS)[number]) => {
    const active = isActive(pathname, item.href);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex flex-1 flex-col items-center gap-0.5 pt-2.5 pb-1 text-[11px] font-medium text-muted-foreground transition-colors",
          active && "font-semibold text-foreground",
        )}
      >
        {/* the index tab: a marigold marker on the page you are on */}
        <span
          aria-hidden
          className={cn(
            "absolute top-0 h-1 w-9 rounded-b-full bg-tag transition-opacity",
            active ? "opacity-100" : "opacity-0",
          )}
        />
        <item.icon className="size-[22px]" strokeWidth={active ? 2.3 : 1.8} />
        {item.label}
      </Link>
    );
  };

  return (
    <>
      {/* Phone: everything under the thumb. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur pb-safe md:hidden"
      >
        <div className="mx-auto flex max-w-2xl items-stretch px-2">
          {tab(home)}
          {tab(products)}
          <div className="flex flex-1 justify-center">
            <Link
              href="/products/new"
              aria-label="Add product"
              className={cn(
                "grid place-items-center bg-tag text-tag-foreground transition-transform active:scale-95",
                flat
                  ? "my-2 size-10 rounded-xl"
                  : "-mt-5 size-14 rounded-full shadow-lg ring-4 shadow-tag-foreground/25 ring-background",
              )}
            >
              <Plus className={flat ? "size-6" : "size-7"} strokeWidth={2.6} />
            </Link>
          </div>
          {tab(share)}
          {tab(settings)}
        </div>
      </nav>

      {/* Wider screens: the same places, down the side like a contents page. */}
      <nav
        aria-label="Main"
        className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r bg-card p-4 md:flex"
      >
        <Link href="/" aria-label="Katalog home" className="mb-6 flex h-10 items-center px-2">
          <Wordmark className="text-2xl" />
        </Link>
        <Link
          href="/products/new"
          className="mb-4 flex h-11 items-center justify-center gap-2 rounded-xl bg-tag font-semibold text-tag-foreground hover:brightness-95"
        >
          <Plus className="size-5" strokeWidth={2.4} /> Add product
        </Link>
        <p className="mb-1 px-3 font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">Contents</p>
        {ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted",
                active && "bg-secondary font-semibold text-foreground",
              )}
            >
              {active && <span aria-hidden className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-tag" />}
              <item.icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

export function SellerNav() {
  const pathname = usePathname();
  return <SellerNavView pathname={pathname} />;
}
