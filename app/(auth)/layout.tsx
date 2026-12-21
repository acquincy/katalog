import Link from "next/link";
import { SocialCoins } from "@/components/auth/auth-art";
import { AuthIntro } from "@/components/auth/auth-intro";
import { LogoMark, Wordmark } from "@/components/catalogue";

/**
 * Sign in, sign up and verify email share this frame. On a phone a violet
 * checker band sits on top, with the apps a seller shares to as big 3D buttons
 * behind the words, and the form rises over it on a white sheet; on wide
 * screens the form takes the left side and the band the right. GATE: IDEA-WP-22-5
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-card lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <header className="checker relative isolate overflow-hidden pt-safe text-white lg:order-2 lg:flex lg:flex-col lg:justify-center lg:border-l-[1.5px] lg:border-ink">
        <SocialCoins />

        <div className="mx-auto w-full max-w-md px-4 pt-3.5 pb-[34px] lg:max-w-xl lg:px-12 lg:py-16">
          <Link
            href="/sign-in"
            aria-label="Katalog"
            className="inline-flex items-center gap-2.5 font-heading text-[19px] font-extrabold tracking-[-0.02em] [text-shadow:1.5px_1.5px_0_#0b0b10] lg:hidden"
          >
            {/* white tile, black K: it stands out on the violet */}
            <LogoMark tone="white" className="size-10 drop-shadow-[2px_2px_0_#0b0b10]" />
            Katalog
          </Link>

          <h2 className="mt-6 text-2xl leading-[1.15] font-extrabold tracking-[-0.03em] lg:mt-0 lg:text-center lg:text-5xl">
            Your shop,
            <br />
            one link away.
          </h2>
          <AuthIntro />
        </div>
      </header>

      <main className="relative z-10 -mt-4 flex flex-1 animate-rise flex-col rounded-t-2xl bg-card px-5 pt-6 pb-safe shadow-[0_-1.5px_0_0_var(--ink)] lg:order-1 lg:mt-0 lg:justify-center lg:rounded-none lg:px-10 lg:py-12 lg:shadow-none">
        <div className="mx-auto w-full max-w-md">
          <Link href="/sign-in" aria-label="Katalog" className="mb-10 hidden lg:inline-flex">
            <Wordmark />
          </Link>
          {children}
        </div>
      </main>
    </div>
  );
}
