import type { Metadata } from "next";
import { LandingBar, LandingFooter } from "@/components/landing/sections";

export const metadata: Metadata = {
  title: "Terms and conditions",
  description: "What Katalog does, what stays between you and your customer, and what we keep.",
};

/*
 * A first draft in plain words. Everything here is what the web app does today; it has not
 * been read by a lawyer, and the founder has yet to settle what is listed in the idea file.
 * GATE: IDEA-WP-22-7
 */

const TERMS = [
  {
    title: "What Katalog is",
    lines: [
      "Katalog gives you a shop page for your products and a link to share it. By opening a shop, you agree to these terms.",
      "Katalog is not the seller. We don’t own, check, sell or deliver anything you see in a shop.",
    ],
  },
  {
    title: "Your shop",
    lines: [
      "Use your own WhatsApp number, and keep your prices and pictures honest.",
      "Only list what you’re allowed to sell. No stolen, fake or illegal goods.",
      "We can hide or close a shop that breaks these terms.",
    ],
  },
  {
    title: "Your pictures and words",
    lines: ["They stay yours. You let us show them in your shop, and in the previews people see when the link is shared."],
  },
  {
    title: "Orders, payment and delivery",
    lines: [
      "These are between the seller and the customer. They agree the price, the payment and the delivery on WhatsApp.",
      "Katalog takes no payments and holds no money, so refunds are settled between the two of you as well.",
      "If you’re buying, be sure of the seller before you pay.",
    ],
  },
  {
    title: "When things change",
    lines: [
      "We may add, change or remove parts of Katalog, and it may sometimes be down.",
      "If these terms change, the date at the top changes too.",
    ],
  },
];

const DATA = [
  {
    title: "What we keep",
    lines: [
      "Your email, your shop’s name, picture and details, your WhatsApp number, your products, and whether you’ve shared your shop yet. We use them to run your shop.",
      "Your password, scrambled so nobody can read it, not even us.",
      "Feedback you send us, and our reply.",
      "When you open an account or set a new password, Cloudflare checks that you’re a person and not a robot. It sees your internet address and browser to do that.",
      "Companies we pay to run Katalog hold this for us: Vercel (the site), Neon (the records), Cloudflare (the pictures) and Resend (our emails).",
      "A record of what you add, change or delete in your shop, so we can keep the site safe.",
      "If you stop using Katalog, we keep all of this.",
    ],
  },
  {
    title: "What customers see",
    lines: ["Your shop and its products. The WhatsApp button opens a chat with your number. Your email is never shown."],
  },
  {
    title: "If you’re a customer",
    lines: [
      "You don’t need an account. Your cart stays in your own browser, and we don’t ask for your name, number or address.",
      "What you send the seller goes through WhatsApp, not through us.",
      "We count how many people visit a shop, which app they came from, and how many add to a cart or tap through to the seller. We keep only the totals for each day, nothing about you. Your browser remembers what it has counted that day.",
    ],
  },
  {
    title: "Cookies",
    lines: ["One to keep a seller signed in, and one that lasts an hour while you confirm a code we emailed you. None for ads or tracking."],
  },
];

function Part({ title, lines }: { title: string; lines: string[] }) {
  return (
    <section className="border-t-[1.5px] border-ink/12 py-6 md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
      <h3 className="font-sans text-lg leading-snug font-bold tracking-[-0.02em]">{title}</h3>
      <div className="mt-2 flex flex-col gap-2.5 text-base leading-relaxed text-pretty text-ink/80 md:mt-0">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
}

export default function TermsPage() {
  return (
    <div className="day">
      <LandingBar />
      <main className="bg-white text-ink">
        <div className="mx-auto w-full max-w-3xl px-5 pt-10 pb-16 md:px-8 md:pt-16 md:pb-24">
          <h1 className="land-title">Terms and conditions</h1>
          <p className="mt-3 mb-8 text-[15px] text-muted-foreground">Last updated 23 December 2026</p>
          {TERMS.map((part) => (
            <Part key={part.title} {...part} />
          ))}
          <h2 id="data" className="land-title mt-12 mb-8 scroll-mt-[84px] md:mt-16">
            Your data
          </h2>
          {DATA.map((part) => (
            <Part key={part.title} {...part} />
          ))}
        </div>
      </main>
      <LandingFooter page="/about" />
    </div>
  );
}
