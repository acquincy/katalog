import type { Viewport } from "next";
import Link from "next/link";
import { AuthKey } from "@/components/auth/auth-key";
import { LogoMark, Wordmark } from "@/components/catalogue";

/** The phone's status bar runs on from the violet half. */
export const viewport: Viewport = { themeColor: "#5b34d9" };

/**
 * Sign in, sign up and verify email share this frame, cut in half: the form on white, and
 * a violet half with a 3D key that opens the shop. On a phone the violet half is on top and
 * the form rises over it as a sheet; on wide screens they stand side by side.
 * GATE: IDEA-WP-22-5, IDEA-WP-22-13
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-white lg:grid lg:grid-cols-2">
      <header className="[--band:clamp(13rem,var(--sh,100svh)*0.33,17.5rem)] relative isolate overflow-hidden bg-primary pt-safe text-white lg:sticky lg:top-0 lg:order-2 lg:h-dvh lg:min-h-[600px] lg:border-l-[1.5px] lg:border-ink">
        <AuthKey className="right-[-0.875rem] bottom-2.5 -z-10 w-[min(66vw,var(--band)-0.25rem,100vw-8.5rem)] lg:right-auto lg:bottom-0 lg:left-1/2 lg:w-[min(83vh,50vw)] lg:-translate-x-1/2" />

        <div className="pointer-events-none flex h-(--band) flex-col px-5 lg:h-auto lg:items-center lg:px-8 lg:pt-[clamp(2rem,7vh,4rem)]">
          <Link
            href="/"
            aria-label="Katalog"
            className="pointer-events-auto mt-4 flex h-11 w-fit items-center gap-2.5 rounded-md font-heading text-[calc(1rem/var(--tz,1))] font-bold tracking-[-0.02em] outline-none focus-visible:ring-2 focus-visible:ring-white lg:hidden"
          >
            {/* white tile, black K: it stands out on the violet */}
            <LogoMark tone="white" className="size-[2.1rem]" />
            Katalog
          </Link>
          <h2 className="mt-5 max-w-[9.5rem] text-[calc(1.5rem/var(--tz,1))] leading-[1.1] font-extrabold tracking-[-0.045em] sm:max-w-xs sm:text-4xl lg:mt-0 lg:max-w-none lg:text-center lg:text-[2.375rem] lg:leading-[1.06]">
            Come in, we’re open.
          </h2>
        </div>
      </header>

      <main className="relative z-10 -mt-4 flex flex-1 flex-col rounded-t-2xl bg-white px-5 pb-safe shadow-[0_-1.5px_0_0_var(--ink)] lg:order-1 lg:mt-0 lg:rounded-none lg:px-16 lg:shadow-none">
        <Link
          href="/"
          aria-label="Katalog"
          className="mt-7 hidden h-11 w-fit items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring lg:flex"
        >
          <Wordmark />
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col pt-7 pb-10 lg:justify-center lg:pt-6">{children}</div>
      </main>
    </div>
  );
}
