import Link from "next/link";
import { PriceTag, Wordmark } from "@/components/catalogue";

/** A few lines from the contents page of a catalogue, to dress the cover. */
const CONTENTS = [
  { no: "01", name: "Ankara Wrap Dress", price: "₦45,000" },
  { no: "02", name: "Adire Two-Piece Set", price: "₦38,000" },
  { no: "03", name: "Beaded Clutch Bag", price: "₦12,000" },
];

/**
 * Sign in, sign up and verify email share this frame: the form on cream paper,
 * and on wide screens the front cover of a catalogue filling the other half.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative isolate hidden overflow-hidden bg-jacket text-jacket-foreground lg:flex lg:flex-col lg:justify-between lg:py-12 lg:pr-12 lg:pl-16 xl:pl-20">
        <div aria-hidden className="cover-pattern absolute inset-0 -z-10 opacity-15" />
        <div aria-hidden className="absolute inset-y-0 left-0 w-6 border-r border-dashed border-current/35 bg-black/15" />

        <Wordmark className="text-2xl" />

        <div>
          <p className="font-mono text-xs tracking-[0.2em] uppercase opacity-80">Your catalogue</p>
          <p className="mt-3 max-w-md font-heading text-5xl leading-[1.04] font-bold tracking-tight text-balance xl:text-6xl">
            Everything you sell, on one link.
          </p>
          <ul className="mt-10 flex max-w-md flex-col">
            {CONTENTS.map((item) => (
              <li
                key={item.no}
                className="flex items-center gap-3 border-t border-dashed border-current/30 py-3.5 last:border-b"
              >
                <span className="font-mono text-xs tracking-wider opacity-70">No. {item.no}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                <PriceTag size="sm">{item.price}</PriceTag>
              </li>
            ))}
          </ul>
        </div>

        <p className="max-w-sm text-sm leading-relaxed opacity-85">
          Add your products, set your prices, and share them on WhatsApp, Instagram and anywhere else you sell.
        </p>
      </aside>

      <main className="mx-auto flex w-full max-w-md flex-col px-5 pt-6 pb-safe lg:justify-center lg:px-8 lg:py-12">
        <Link href="/sign-in" aria-label="Katalog" className="self-start lg:hidden">
          <Wordmark />
        </Link>
        {/* On a phone the cover shrinks to a strip, so the form stays above the keyboard. */}
        <div className="relative isolate mt-5 overflow-hidden rounded-2xl bg-jacket py-4 pr-4 pl-8 text-jacket-foreground shadow-lg shadow-foreground/15 lg:hidden">
          <div aria-hidden className="cover-pattern absolute inset-0 -z-10 opacity-15" />
          <div aria-hidden className="absolute inset-y-0 left-0 w-3.5 border-r border-dashed border-current/35 bg-black/15" />
          <p className="font-heading text-xl leading-tight font-bold tracking-tight">Everything you sell, on one link.</p>
        </div>
        <div className="mt-7 lg:mt-0">{children}</div>
      </main>
    </div>
  );
}
