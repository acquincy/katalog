import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-5 flex items-center gap-2 md:mb-7">
      {back && (
        <Link
          href={back}
          aria-label="Back"
          className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full text-foreground outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronLeft className="size-6" strokeWidth={2.4} />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-lg leading-tight font-extrabold tracking-[-0.03em] md:text-2xl">{title}</h1>
        {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-xl bg-muted" />
      ))}
    </div>
  );
}
