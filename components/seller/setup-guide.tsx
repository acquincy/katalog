import Link from "next/link";
import { Check, ChevronRight, CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Fix, SetupStep } from "@/lib/setup";
import { cn } from "@/lib/utils";

const ROW = "flex min-h-11 items-center gap-3 px-4 outline-none md:px-5";
const TAP = "transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/**
 * What to do next, right under the seller's profile: the steps that get a shop working,
 * with the next one open and holding a violet button. It goes away when all are
 * done. GATE: IDEA-WP-22-17
 */
export function SetupGuide({ steps, className }: { steps: SetupStep[]; className?: string }) {
  const done = steps.filter((s) => s.done).length;
  const next = steps.findIndex((s) => !s.done);

  return (
    <section aria-labelledby="setup-title" className={cn("sticker rounded-xl bg-card pt-4 pb-2 md:pt-5", className)}>
      <div className="flex items-baseline justify-between gap-3 px-4 md:px-5">
        <h2 id="setup-title" className="text-[17px] leading-tight font-extrabold tracking-[-0.03em] md:text-lg">
          Set up your shop
        </h2>
        <span className="shrink-0 text-[13px] font-semibold text-muted-foreground tabular-nums">
          {done} of {steps.length}
        </span>
      </div>
      <div aria-hidden className="mt-3 mb-2 flex gap-1.5 px-4 md:px-5">
        {steps.map((s, i) => (
          <span key={s.key} className={cn("ink-line h-1.5 flex-1 rounded-full", i < done ? "bg-primary" : "bg-card")} />
        ))}
      </div>

      <ol>
        {steps.map((step, i) =>
          step.done ? (
            <li key={step.key} className={cn(ROW, "text-muted-foreground")}>
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-white">
                <Check aria-hidden className="size-3.5" strokeWidth={3.2} />
              </span>
              <span className="text-[15px] font-medium">{step.title}</span>
              <span className="sr-only">Done</span>
            </li>
          ) : i === next ? (
            <li key={step.key} aria-current="step" className="mx-2 my-1 rounded-lg bg-secondary px-2 py-3 md:mx-3">
              <div className="flex gap-3">
                <Number>{i + 1}</Number>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] leading-6 font-bold">{step.title}</p>
                  <p className="text-sm text-muted-foreground">{step.hint}</p>
                  <Button size="touch-sm" nativeButton={false} render={<Link href={step.href} />} className="mt-2.5 mb-[3px]">
                    {step.action}
                  </Button>
                </div>
              </div>
            </li>
          ) : (
            <li key={step.key}>
              <Link href={step.href} className={cn(ROW, TAP)}>
                <Number>{i + 1}</Number>
                <span className="flex-1 text-[15px] font-medium">{step.title}</span>
                <ChevronRight aria-hidden className="size-[18px] text-muted-foreground" />
              </Link>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}

function Number({ children }: { children: React.ReactNode }) {
  return (
    <span className="ink-line grid size-6 shrink-0 place-items-center rounded-full bg-card text-xs font-bold tabular-nums">
      {children}
    </span>
  );
}

/** Once the shop is set up: only what stops a customer buying. Nothing to fix, no card. */
export function FixList({ fixes, className }: { fixes: Fix[]; className?: string }) {
  return (
    <section aria-labelledby="fix-title" className={cn("sticker rounded-xl bg-card pt-4 pb-2 md:pt-5", className)}>
      <h2 id="fix-title" className="px-4 pb-1.5 text-[17px] leading-tight font-extrabold tracking-[-0.03em] md:px-5 md:text-lg">
        Needs fixing
      </h2>
      <ul>
        {fixes.map((fix) => (
          <li key={fix.key}>
            <Link href={fix.href} className={cn(ROW, TAP, "py-2.5")}>
              <CircleAlert aria-hidden className="size-5 shrink-0 text-stamp" strokeWidth={2.2} />
              <span className="line-clamp-2 min-w-0 flex-1 text-[15px] leading-snug font-medium">{fix.title}</span>
              <span className="shrink-0 text-sm font-bold text-primary">{fix.action}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
