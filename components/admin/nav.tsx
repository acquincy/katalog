"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut } from "lucide-react";
import { adminSignOut } from "@/app/admin/actions";
import { LogoMark } from "@/components/catalogue";
import { cn } from "@/lib/utils";

const PAGES = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/review", label: "Review" },
  { href: "/admin/shops", label: "Shops" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/feedback", label: "Feedback" },
  { href: "/admin/activity", label: "Activity" },
];

export function AdminNav({ waiting }: { waiting: number }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 pt-safe">
      <span aria-hidden className="glass-fade" />
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 px-4 sm:px-5 md:h-16 md:flex-nowrap md:px-8">
        <Link
          href="/admin"
          className="flex h-13 items-center gap-2.5 rounded-md font-heading text-[15px] font-bold tracking-[-0.02em] outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <LogoMark className="size-[2em]" />
          Admin
        </Link>
        <nav aria-label="Admin" className="no-scrollbar order-last -mx-4 flex w-[calc(100%+2rem)] gap-1.5 overflow-x-auto px-4 py-1.5 md:order-none md:mx-0 md:w-auto md:flex-1 md:px-0">
          {PAGES.map(({ href, label }) => {
            const here = href === "/admin" ? path === href : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={here ? "page" : undefined}
                className={cn(
                  "relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold outline-none after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:ring-2 focus-visible:ring-ring",
                  here ? "bg-ink text-white" : "hover:bg-secondary",
                )}
              >
                {label}
                {href === "/admin/review" && waiting > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-bold text-white tabular-nums">
                    {waiting}
                    <span className="sr-only"> waiting</span>
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <form action={adminSignOut} className="ml-auto">
          <button
            type="submit"
            aria-label="Sign out"
            className="-mr-2 grid size-11 place-items-center rounded-full outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogOut aria-hidden className="size-5" />
          </button>
        </form>
      </div>
    </header>
  );
}
