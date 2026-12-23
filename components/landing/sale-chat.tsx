"use client";

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { formatNaira } from "@/lib/money";
import { cn } from "@/lib/utils";

/*
 * One sale from start to end, as a chat: the cart arrives from the shop, the vendor
 * answers, the customer pays the vendor, the order goes out. The first message reads like
 * the one lib/cart-link.ts writes. The bubbles are thick, like the ones on the 3D stall,
 * and land one after another the first time they are seen. GATE: IDEA-WP-22-7
 */

const CART = [
  { item: "1 × Yellow handbag", kobo: 1_200_000 },
  { item: "1 × Gold heels", kobo: 2_700_000 },
];
const TOTAL = CART.reduce((sum, line) => sum + line.kobo, 0);

/** The bubble's corner that points at who is talking, as thick as the bubble. */
function Tail() {
  const shape = "M1 -2 L5 19 L27 -2";
  return (
    <svg aria-hidden viewBox="0 0 30 22" className="bubble-tail">
      <path d={shape} transform="translate(8 8)" className="fill-ink stroke-ink" strokeWidth="3" strokeLinejoin="round" />
      {[8, 7, 6, 5, 4, 3, 2, 1].map((by) => (
        <path key={by} d={shape} transform={`translate(${by} ${by})`} fill="var(--edge)" />
      ))}
      <path d={shape} fill="var(--face)" className="stroke-ink" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function Says({ by, mine, named, children }: { by: string; mine?: boolean; named?: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("bubble-row flex max-w-[88%] flex-col gap-2", mine ? "items-end self-end" : "items-start self-start")}>
      <span className={cn("px-1 text-[13px] font-semibold text-lavender", !named && "sr-only")}>{by}</span>
      <div className={cn("bubble px-[18px] py-3.5 text-base leading-snug font-semibold text-pretty md:text-[17px]", mine && "bubble-mine")}>
        {children}
        <Tail />
      </div>
    </li>
  );
}

export function SaleChat() {
  const chat = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = chat.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // already on the screen: leave it be, rather than taking it away to bring it back
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.setAttribute("data-wait", "");
    const watcher = new IntersectionObserver(
      ([seen]) => {
        if (!seen.isIntersecting) return;
        el.removeAttribute("data-wait");
        watcher.disconnect();
      },
      { threshold: 0.3 },
    );
    watcher.observe(el);
    return () => {
      watcher.disconnect();
      el.removeAttribute("data-wait");
    };
  }, []);

  return (
    <ol ref={chat} aria-label="A sale, from the cart to the delivery" className="bubbles flex flex-col gap-9">
      <Says by="Your customer" named>
        <p>Hi Amaka Styles, I’d like these from your Katalog shop:</p>
        <ul className="mt-3 flex flex-col gap-1.5 font-bold tabular-nums">
          {CART.map(({ item, kobo }) => (
            <li key={item} className="flex justify-between gap-5">
              <span>{item}</span>
              <span>{formatNaira(kobo)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between gap-5 rounded-full bg-lavender px-4 py-2 font-extrabold tabular-nums">
          <span>Total</span>
          <span>{formatNaira(TOTAL)}</span>
        </p>
      </Says>
      <Says by="You" mine named>
        Yes, I have both! Sending my account details now.
      </Says>
      <Says by="Your customer">
        <span className="flex items-center gap-2.5">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-white">
            <Check aria-hidden className="size-3.5" strokeWidth={3.4} />
          </span>
          Payment made
        </span>
      </Says>
      <Says by="You" mine>
        Got it, thank you! Your order is on its way.
      </Says>
    </ol>
  );
}
