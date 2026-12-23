import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FeedbackAnswer } from "@/components/admin/feedback-answer";
import { Empty, PanelSkeleton, Title } from "@/components/admin/parts";
import { FEEDBACK_KINDS, type AdminFeedback } from "@/lib/feedback";
import { requireAdmin } from "@/lib/server/admin-auth";
import { allFeedback } from "@/lib/server/feedback-store";

export const metadata: Metadata = { title: "Feedback" };

/** What people said, unanswered first. GATE: IDEA-WP-22-19 */
export default function AdminFeedbackPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Inbox />
    </Suspense>
  );
}

const WHEN = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
const open = (f: AdminFeedback) => f.status === "new" || f.status === "looking";

async function Inbox() {
  await requireAdmin();
  const all = await allFeedback();
  const waiting = all.filter(open);
  const finished = all.filter((f) => !open(f));
  return (
    <>
      <Title count={waiting.length}>Feedback</Title>
      {waiting.length === 0 ? <Empty>Nothing waiting</Empty> : <Cards items={waiting} />}
      {finished.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-4 text-[17px] leading-tight font-extrabold tracking-[-0.03em]">Finished</h2>
          <Cards items={finished} />
        </section>
      )}
    </>
  );
}

function Cards({ items }: { items: AdminFeedback[] }) {
  return (
    <ul className="grid items-start gap-4 lg:grid-cols-2">
      {items.map((f) => (
        <li key={f.id} className="sticker min-w-0 rounded-xl bg-card p-4 md:p-5">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="font-bold">{FEEDBACK_KINDS.find((k) => k.id === f.kind)?.label}</span>
            <time dateTime={f.created_at} className="text-muted-foreground tabular-nums">
              {WHEN.format(new Date(f.created_at))}
            </time>
          </p>
          <p className="mt-2 text-[15px] break-words whitespace-pre-line">{f.message}</p>
          <p className="mt-2 text-sm break-words text-muted-foreground">
            {f.shop ? (
              <Link href={`/s/${f.shop.slug}`} className="font-semibold text-foreground underline underline-offset-4">
                {f.shop.name}
              </Link>
            ) : f.email ? (
              "No shop yet"
            ) : (
              "Not signed in"
            )}
            {f.email && <>, {f.email}</>}
            {f.page && <>, on {f.page}</>}
          </p>
          <FeedbackAnswer key={`${f.status} ${f.reply}`} id={f.id} status={f.status} reply={f.reply} reachable={f.email !== null} />
        </li>
      ))}
    </ul>
  );
}
