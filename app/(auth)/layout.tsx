import Link from "next/link";
import { AuthArt } from "@/components/auth/auth-art";
import { LogoMark, Wordmark } from "@/components/catalogue";

/**
 * Sign in, sign up and verify email share this frame. On a phone a violet band
 * with the artwork sits on top and the form rises over it on a white sheet; on
 * wide screens the form takes the left side and the band the right.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-card lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <header className="bg-hero relative isolate overflow-hidden pt-safe text-white lg:order-2 lg:flex lg:flex-col lg:justify-center">
        <div className="dot-grid absolute inset-0 -z-10" />
        <div className="absolute -top-24 -right-20 -z-10 size-72 rounded-full bg-[#a78bfa]/30 blur-3xl" />
        <div className="absolute -bottom-28 -left-16 -z-10 size-64 rounded-full bg-[#ec4899]/15 blur-3xl" />
        <svg aria-hidden className="absolute -top-28 -right-28 -z-10 size-96 opacity-[0.14]" viewBox="0 0 200 200">
          {[34, 54, 74, 94].map((r) => (
            <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="white" strokeWidth="0.7" />
          ))}
        </svg>

        <div className="mx-auto w-full max-w-md px-5 pt-3 pb-12 lg:max-w-xl lg:px-12 lg:py-16">
          <div className="flex items-center justify-between lg:hidden">
            <Link href="/sign-in" aria-label="Katalog" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
              <span className="rounded-lg bg-white/15 p-0.5 ring-1 ring-white/25">
                <LogoMark className="size-7" />
              </span>
              Katalog
            </Link>
            <span className="rounded-lg bg-white/12 px-3 py-1 text-[11px] font-semibold tracking-wide ring-1 ring-white/20">
              For social sellers
            </span>
          </div>

          <AuthArt className="mt-4 lg:mt-0 lg:mb-24 lg:scale-[1.4] xl:scale-[1.55]" />

          <h2 className="mt-5 text-[1.6rem] leading-[1.08] font-extrabold tracking-tight text-balance lg:mt-0 lg:text-center lg:text-5xl">
            Your shop, one link away.
          </h2>
          <p className="mt-1 text-[13px] leading-snug text-white/75 lg:mx-auto lg:mt-4 lg:max-w-sm lg:text-center lg:text-base">
            Post it on Status, Instagram or TikTok. Customers send their cart to your WhatsApp.
          </p>
        </div>
      </header>

      <main className="relative z-10 -mt-8 flex flex-1 animate-rise flex-col rounded-t-3xl bg-card px-5 pt-2.5 pb-safe shadow-[0_-8px_24px_-11px_rgb(40_16_110/.16)] lg:order-1 lg:mt-0 lg:justify-center lg:rounded-none lg:px-10 lg:py-12 lg:shadow-none">
        <div className="mx-auto w-full max-w-md">
          <span aria-hidden className="mx-auto mb-5 block h-1.5 w-11 rounded-full bg-foreground/10 lg:hidden" />
          <Link href="/sign-in" aria-label="Katalog" className="mb-10 hidden lg:inline-flex">
            <Wordmark />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
