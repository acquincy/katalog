import type { Metadata } from "next";
import { Suspense } from "react";
import { FeedbackForm } from "@/components/feedback/feedback-form";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { cleanPage, FEEDBACK_KINDS, FEEDBACK_STATUSES, type Feedback } from "@/lib/feedback";
import { feedbackOf } from "@/lib/server/feedback-store";
import { currentSeller } from "@/lib/server/seller-session";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Feedback", description: "Tell Katalog what to fix or add." };

type Search = Promise<{ from?: string | string[] }>;

/** Tell Katalog something; a seller also sees what became of everything they sent. GATE: IDEA-WP-22-19 */
export default function FeedbackPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-16 sm:px-5 md:pt-8">
      <PageHeader title="Feedback" back="/" />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Body searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Body({ searchParams }: { searchParams: Search }) {
  const [seller, { from }] = await Promise.all([currentSeller(), searchParams]);
  const sent = seller ? await feedbackOf(seller.id) : [];
  return (
    <>
      <FeedbackForm page={cleanPage(from)} signedIn={seller !== null} />
      {sent.length > 0 && (
        <section aria-labelledby="sent-title" className="mt-9">
          <h2 id="sent-title" className="mb-3 text-[17px] leading-tight font-extrabold tracking-[-0.03em]">
            What you sent
          </h2>
          <ul className="flex flex-col gap-3">
            {sent.map((item) => (
              <Sent key={item.id} item={item} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const DAY = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" });

function Sent({ item }: { item: Feedback }) {
  return (
    <li className="rounded-xl bg-card p-4 shadow-[0_0_0_1.5px_var(--ink)]">
      <p className="flex items-center justify-between gap-3 text-sm">
        <span className="text-muted-foreground">
          {FEEDBACK_KINDS.find((k) => k.id === item.kind)?.label}, {DAY.format(new Date(item.created_at))}
        </span>
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", item.status === "new" ? "bg-secondary" : "bg-ink text-white")}>
          {FEEDBACK_STATUSES.find((s) => s.id === item.status)?.label}
        </span>
      </p>
      <p className="mt-2 text-[15px] break-words whitespace-pre-line">{item.message}</p>
      {item.reply && (
        <div className="mt-3 rounded-lg bg-secondary p-3">
          <p className="text-sm font-bold">Katalog</p>
          <p className="mt-0.5 text-[15px] break-words whitespace-pre-line">{item.reply}</p>
        </div>
      )}
    </li>
  );
}
