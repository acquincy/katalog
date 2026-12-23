import Link from "next/link";
import { cn } from "@/lib/utils";

export function Title({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h1 className="mb-5 text-xl leading-tight font-extrabold tracking-[-0.03em] md:text-2xl">
      {children}
      {count !== undefined && <span className="ml-2 text-muted-foreground tabular-nums">{count}</span>}
    </h1>
  );
}

export function Panel({
  title,
  more,
  className,
  children,
}: {
  title: string;
  more?: { href: string; label: string };
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("sticker min-w-0 rounded-xl bg-card p-4 md:p-5", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] leading-tight font-extrabold tracking-[-0.03em]">{title}</h2>
        {more && (
          <Link href={more.href} className="shrink-0 text-sm font-bold text-primary underline-offset-4 hover:underline">
            {more.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-6 text-center text-[15px] text-muted-foreground">{children}</p>;
}

export function PanelSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-56 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
