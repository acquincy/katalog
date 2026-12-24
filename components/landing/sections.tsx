import Link from "next/link";
import { ArrowUp, Check, Minus, Plus } from "lucide-react";
import QRCode from "qrcode";
import { LogoMark, Wordmark } from "@/components/catalogue";
import { Awning } from "@/components/roof";
import { Signboard, SignName } from "@/components/signboard";
import { SocialGlyph } from "@/components/sticker";
import { buttonVariants } from "@/components/ui/button";
import { LOGO } from "@/lib/logo";
import { samplePhotoPath, type SamplePhoto } from "@/lib/sample-photos";
import type { SocialApp } from "@/lib/social-glyphs";
import { cn } from "@/lib/utils";
import { OpeningShutter } from "./opening-shutter";
import { SaleChat } from "./sale-chat";
import { SoldOutDemo } from "./sold-out-demo";

/*
 * The landing page around the 3D story, morning to night: the shop's roof and a shelf
 * of products by day; then, as it gets dark, what is in a shop and who it is between;
 * and at the foot of the page the same shop lit up at night, its shutter rolling open.
 * Everything said here is something the web app does today. GATE: IDEA-WP-22-7, IDEA-WP-22-12
 */

const photo = (key: SamplePhoto) => samplePhotoPath(key, true);

export function LandingBar() {
  return (
    <header className="pt-safe sticky top-0 z-30 bg-white">
      <div className="mx-auto flex h-[60px] max-w-6xl items-center gap-2.5 px-4 sm:px-5 md:px-8">
        <Link href="/about" aria-label="Katalog" className="mr-auto rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Wordmark />
        </Link>
        <Link href="/sign-in" className={cn(buttonVariants({ variant: "outline", size: "touch-sm" }))}>
          Sign in
        </Link>
        <Link href="/sign-up" className={cn(buttonVariants({ size: "touch-sm" }), "hidden sm:inline-flex")}>
          Open your shop
        </Link>
      </div>
    </header>
  );
}

/* ---------- the shop by day ---------- */

/** Products cut out of their photos, so they stand on the plank. `size` is how tall next to the tallest. */
const STOCK = {
  handbag: { name: "Yellow handbag", price: "₦12,000", size: 1, px: [509, 617] },
  watch: { name: "Watch", price: "₦35,000", size: 0.84, px: [265, 329] },
  "gold-heels": { name: "Gold heels", price: "₦27,000", size: 0.9, px: [483, 521] },
  shorts: { name: "Denim shorts", price: "₦8,000", size: 0.74, px: [640, 507] },
  perfume: { name: "Perfume", price: "₦15,500", size: 0.82, px: [331, 445] },
  heels: { name: "Print heels", price: "₦21,000", size: 0.68, px: [543, 448] },
  headphones: { name: "Headphones", price: "₦45,000", size: 0.78, px: [408, 442] },
} satisfies Partial<Record<SamplePhoto, { name: string; price: string; size: number; px: [number, number] }>>;
type Stock = keyof typeof STOCK;

/** One product on the plank, its price hanging from the edge. */
function OnShelf({ item, lazy }: { item: Stock; lazy?: boolean }) {
  const { name, price, size, px } = STOCK[item];
  return (
    <li className="flex flex-none flex-col items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/landing/goods/${item}.webp`}
        alt={name}
        width={px[0]}
        height={px[1]}
        loading={lazy ? "lazy" : undefined}
        decoding="async"
        draggable={false}
        style={{ "--size": size } as React.CSSProperties}
      />
      <span className="flex h-(--hung) items-end pb-1.5">
        <span className="ink-line flex h-[27px] items-center rounded-full bg-lavender px-[11px] text-sm font-bold text-ink tabular-nums md:h-8 md:px-3.5 md:text-[17px]">
          {price}
        </span>
      </span>
    </li>
  );
}

/** The whole stock drifting past on its plank, without end: the second copy follows the first round. */
function PassingStock({ label, lazy, className }: { label: string; lazy?: boolean; className?: string }) {
  return (
    <div className={cn("stock", className)}>
      <div className="stock-row">
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy > 0} aria-label={copy ? undefined : label}>
            {(Object.keys(STOCK) as Stock[]).map((item) => (
              <OnShelf key={item} item={item} lazy={lazy} />
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

export function Opening() {
  return (
    <div className="relative">
      <Awning className="relative z-20 -mx-[26px] h-28 w-[calc(100%+52px)] md:-mx-[74px] md:h-[188px] md:w-[calc(100%+148px)]" />
      <div className="under-roof relative -mt-[22px] md:-mt-[46px]">
        <div className="relative flex flex-col items-center px-5 pt-[52px] text-center md:px-8 md:pt-[94px]">
          <h1 className="text-[calc(clamp(2.25rem,10.5vw,4rem)/var(--tz,1))] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance">Your phone is now a shop.</h1>
          <p className="mt-4 mb-6 max-w-[34ch] text-[17px] leading-normal text-balance text-muted-foreground md:mt-[18px] md:mb-7 md:max-w-none md:text-xl">
            Stop sending pictures one by one. Send your shop.
          </p>
          <Link href="/sign-up" className={cn(buttonVariants({ size: "touch" }), "h-[52px] px-6 text-[17px]")}>
            Open your shop
          </Link>
        </div>
        <PassingStock label="Products in a shop" className="mt-5 mb-11 md:mt-9 md:mb-12" />
      </div>
    </div>
  );
}

/* ---------- what a shop comes with ---------- */

function Good({ title, line, wide, children }: { title: string; line: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <li
      className={cn(
        "flex flex-col justify-between gap-6 rounded-[20px] bg-background p-6 text-ink shadow-[0_0_56px_rgb(205_191_255/0.22)] md:min-h-[330px] md:p-8",
        wide && "md:col-span-2 md:flex-row-reverse md:items-end md:gap-8",
      )}
    >
      <div className={cn("flex min-w-0 items-center md:flex-1", wide && "md:justify-end md:self-center")}>{children}</div>
      <div className={cn(wide && "md:w-[248px] md:flex-none")}>
        <h3 className="font-sans text-[19px] leading-tight font-bold tracking-[-0.025em] md:text-xl">{title}</h3>
        <p className="mt-2 text-[15px] leading-normal text-pretty text-muted-foreground md:text-base">{line}</p>
      </div>
    </li>
  );
}

function Photos() {
  return (
    <div className="flex w-full max-w-[376px] gap-2">
      {(["fabric", "handbag", "shirt"] as const).map((key) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={key} src={photo(key)} alt="" loading="lazy" decoding="async" className="h-[138px] min-w-0 flex-1 rounded-xl object-cover md:h-[250px]" />
      ))}
    </div>
  );
}

function SizeChips() {
  const on = ["S", "M", "XL", "38", "16 in"];
  return (
    <div className="flex max-w-[268px] flex-wrap gap-2">
      {["S", "M", "L", "XL", "38", "39", "16 in", "18 in", "5 yd"].map((size) => (
        <span
          key={size}
          className={cn(
            "flex h-10 min-w-10 items-center justify-center rounded-full px-3.5 text-[15px] font-semibold",
            on.includes(size) ? "bg-ink text-white" : "bg-white text-ink",
          )}
        >
          {size}
        </span>
      ))}
    </div>
  );
}

// A real code: it opens the site once the site has a fixed address, and until then only says these words.
const QR = QRCode.create(process.env.KATALOG_PUBLIC_URL || "Katalog. Your phone is now a shop.", { errorCorrectionLevel: "H" }).modules;
const QR_PATH = Array.from(QR.data, (on, i) => (on ? `M${i % QR.size} ${Math.floor(i / QR.size)}h1v1h-1z` : "")).join("");

function QrArt() {
  return (
    <div className="relative rounded-xl bg-white p-3.5">
      <svg aria-hidden viewBox={`0 0 ${QR.size} ${QR.size}`} shapeRendering="crispEdges" className="size-[108px] fill-ink">
        <path d={QR_PATH} />
      </svg>
      <LogoMark className="absolute top-1/2 left-1/2 size-[34px] -translate-1/2" />
    </div>
  );
}

/** A phone's home screen, Katalog in among the apps a vendor already lives in. */
function HomeScreen() {
  const apps: (SocialApp | "katalog")[] = ["whatsapp", "instagram", "tiktok", "facebook", "katalog", "telegram"];
  return (
    <div className="grid grid-cols-3 gap-3.5">
      {apps.map((app) =>
        app === "katalog" ? (
          <LogoMark key={app} className="size-[60px]" />
        ) : (
          <span key={app} className="grid size-[60px] place-items-center rounded-[22%] bg-white text-ink">
            <SocialGlyph app={app} className="size-[56%]" />
          </span>
        ),
      )}
    </div>
  );
}

export function Shelf() {
  return (
    <section id="shop" className="mx-auto w-full max-w-6xl scroll-mt-[84px] px-5 pb-20 md:px-8 md:pb-[104px]">
      <h2 className="land-title">What’s in the shop.</h2>
      <ul className="mt-7 grid gap-3.5 md:mt-11 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
        <Good wide title="Show every side" line="Up to 5 pictures on each product.">
          <Photos />
        </Good>
        <Good title="“Do you have my size?”" line="Tap the sizes you have. They’ll see.">
          <SizeChips />
        </Good>
        <Good title="“Is this available?”" line="Flip Sold out and nobody has to ask.">
          <SoldOutDemo photo={photo("gold-heels")} />
        </Good>
        <Good title="Your own QR card" line="Stick it on your packaging. One scan opens your shop.">
          <QrArt />
        </Good>
        <Good title="Built for mobile" line="Put Katalog on your home screen. Customers can add your shop too.">
          <HomeScreen />
        </Good>
      </ul>
    </section>
  );
}

/* ---------- nobody in the middle ---------- */

export function Between() {
  return (
    <section id="between" className="mx-auto grid w-full max-w-6xl scroll-mt-[84px] items-center gap-10 px-5 pb-20 md:grid-cols-2 md:gap-16 md:px-8 md:pb-[104px] lg:gap-24">
      <div>
        <h2 className="land-title">It stays between you and your customer.</h2>
        <ul className="mt-7 md:mt-9">
          {["They chat with you, on your own WhatsApp", "They pay you, not us", "They never have to sign up"].map((item) => (
            <li key={item} className="flex gap-3.5 border-t-[1.5px] border-lavender/30 py-[15px] text-base leading-snug font-medium md:text-[17px]">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-lavender text-ink">
                <Check aria-hidden className="size-3.5" strokeWidth={3.2} />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </div>
      <SaleChat />
    </section>
  );
}

/* ---------- questions ---------- */

const QUESTIONS = [
  {
    q: "How do customers pay me?",
    a: "Directly, the way they do now. Katalog never touches the money.",
  },
  {
    q: "Which apps can I share to?",
    a: "WhatsApp, Instagram, TikTok, Facebook, X and Telegram.",
  },
  {
    q: "What do I need to start?",
    a: "Your phone, an email, your WhatsApp number and a picture.",
  },
];

export function Questions() {
  return (
    <section id="questions" className="mx-auto grid w-full max-w-6xl scroll-mt-[84px] gap-8 px-5 pb-[72px] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16 md:px-8 md:pb-[88px]">
      <h2 className="land-title">Before you ask.</h2>
      <div className="border-b-[1.5px] border-lavender/40">
        {QUESTIONS.map(({ q, a }, i) => (
          <details key={q} name="questions" open={i === 0} className="question group border-t-[1.5px] border-lavender/40">
            <summary className="flex cursor-pointer list-none items-center gap-4 rounded-md py-[22px] text-[17px] leading-snug font-bold tracking-[-0.02em] outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-[19px] [&::-webkit-details-marker]:hidden">
              <span className="flex-1">{q}</span>
              <Plus aria-hidden className="size-5 shrink-0 group-open:hidden" strokeWidth={2.4} />
              <Minus aria-hidden className="hidden size-5 shrink-0 group-open:block" strokeWidth={2.4} />
            </summary>
            <p className="max-w-[56ch] pb-6 text-[15px] leading-relaxed text-pretty text-[#d9d0ff] md:text-[17px]">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------- the shop at night ---------- */

export function OpenUp() {
  return (
    <section>
      <div className="flex flex-col items-center px-5 pt-8 md:pt-10">
        <Signboard lit size="lg" className="max-w-[340px] md:max-w-[min(960px,100%)]">
          <SignName as="h2">Open for business?</SignName>
        </Signboard>
        {/* the two posts it stands on, down to the roof */}
        <div aria-hidden className="-mt-2 flex h-8 w-[200px] justify-between md:h-10 md:w-[560px]">
          <span className="w-2.5 border-x-[1.5px] border-ink bg-[#2c1680]" />
          <span className="w-2.5 border-x-[1.5px] border-ink bg-[#2c1680]" />
        </div>
      </div>
      <Awning className="relative z-20 -mx-[18px] h-[78px] w-[calc(100%+36px)] md:-mx-[54px] md:h-[132px] md:w-[calc(100%+108px)]" />
      <div className="relative -mt-4 h-[300px] overflow-hidden bg-[radial-gradient(ellipse_at_50%_30%,#ffffff,#efe9ff_55%,#cdbfff)] text-ink md:-mt-[26px] md:h-[372px]">
        {/* the shelf stands at the bottom, so the roof covers nothing on it */}
        <div className="absolute inset-x-0 bottom-0">
          <PassingStock label="Products in the shop at night" lazy className="stock-night" />
        </div>
        <OpeningShutter>
          <svg viewBox="0 0 32 32" className="absolute top-1/2 left-1/2 h-[62%] -translate-1/2 fill-primary">
            <g transform={LOGO.transform}>
              {LOGO.strokes.map((d) => (
                <path key={d} d={d} />
              ))}
            </g>
          </svg>
          <span className="absolute inset-x-0 bottom-0 h-[22px] border-y-[1.5px] border-ink bg-[#3f22a8]" />
        </OpeningShutter>
      </div>
      <div className="relative border-y-[1.5px] border-ink bg-primary">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 pt-[26px] pb-[30px] md:flex-row md:items-center md:gap-8 md:px-8 md:py-[30px]">
          <p className="flex-1 text-lg leading-snug font-semibold text-balance md:text-[22px]">Put up your first product today.</p>
          <Link href="/sign-up" className={cn(buttonVariants({ variant: "outline", size: "touch" }), "h-[52px] px-8 text-[17px] text-ink md:h-14")}>
            Open your shop
          </Link>
        </div>
      </div>
    </section>
  );
}

const AROUND = [
  { to: "#how", label: "How it works" },
  { to: "#name", label: "Name your shop" },
  { to: "#shop", label: "What’s in the shop" },
  { to: "#between", label: "You and your customer" },
  { to: "#questions", label: "Questions" },
];
const SMALL_PRINT = [
  { to: "/terms", label: "Terms and conditions" },
  { to: "/terms#data", label: "Your data" },
  { to: "/feedback", label: "Feedback" },
];

function FooterLinks({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-2 font-sans text-[15px] font-bold tracking-[-0.01em]">{title}</h2>
      <ul>
        {links.map(({ to, label }) => (
          <li key={to}>
            <a
              href={to}
              className="-mx-1 inline-block rounded-md px-1 py-2 text-[15px] leading-snug text-lavender outline-none hover:text-white hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** `page` is where the landing page is, for a page that is not it. */
export function LandingFooter({ page = "" }: { page?: string }) {
  return (
    <footer className="pb-safe bg-[radial-gradient(ellipse_70%_60%_at_50%_0,#4526a6,transparent_72%)]">
      <div className="mx-auto w-full max-w-6xl px-5 pt-12 pb-7 md:px-8 md:pt-16 md:pb-9">
        <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] md:gap-12">
          <div className="col-span-2 md:col-span-1">
            <Wordmark className="text-xl [&>svg]:size-[2.625rem]" />
            <p className="mt-4 text-[15px] text-lavender">Your phone is now a shop.</p>
          </div>
          <FooterLinks title="Look around" links={AROUND.map((link) => ({ ...link, to: page + link.to }))} />
          <FooterLinks title="Small print" links={SMALL_PRINT} />
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t-[1.5px] border-lavender/25 pt-5 text-sm text-lavender md:mt-14">
          <p>© 2026 Katalog. Made for Nigerian sellers.</p>
          <a
            href="#top"
            className="-mx-1 flex items-center gap-1.5 rounded-md px-1 py-2 font-semibold text-white outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring"
          >
            Back to top <ArrowUp aria-hidden className="size-4" strokeWidth={2.4} />
          </a>
        </div>
      </div>
    </footer>
  );
}
