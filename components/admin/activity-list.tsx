import Link from "next/link";
import { KeyRound, UserPlus } from "lucide-react";
import { ProductImage } from "@/components/product-image";
import { ShopAvatar } from "@/components/shop-avatar";
import { ACTION_LABEL, type AuditEntry } from "@/lib/audit";
import { timeAgo } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const WHEN = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });

function Picture({ entry }: { entry: AuditEntry }) {
  const box = "size-11 shrink-0";
  if (entry.product) return <ProductImage image={entry.image} name={entry.product.name} sizes="thumb" className={cn(box, "rounded-lg")} />;
  if (entry.shop) return <ShopAvatar shop={{ name: entry.shop.name, logo: entry.image }} className={cn(box, "text-sm")} />;
  const Icon = entry.actor === "admin" ? KeyRound : UserPlus;
  return (
    <span className={cn(box, "grid place-items-center rounded-full bg-secondary")}>
      <Icon aria-hidden className="size-5" />
    </span>
  );
}

/** Who did what, newest first. `brief` leaves out what exactly changed. */
export function ActivityList({ entries, now, brief }: { entries: AuditEntry[]; now: number; brief?: boolean }) {
  return (
    <ol className="divide-y divide-border">
      {entries.map((e) => (
        <li key={e.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
          <Picture entry={e} />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-[15px] leading-snug font-semibold break-words">
                {ACTION_LABEL[e.action]}
                {e.product && <span className="font-normal">: {e.product.name}</span>}
              </p>
              <time dateTime={e.at} title={WHEN.format(new Date(e.at))} className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                {timeAgo(e.at, now)}
              </time>
            </div>
            <p className="text-sm text-muted-foreground">
              {e.actor === "admin" && <span className="mr-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">Admin</span>}
              {e.shop && (
                <Link href={`/admin/shops/${e.shop.id}`} className="underline-offset-4 hover:underline">
                  {e.shop.name}
                </Link>
              )}
            </p>
            {e.reason && <p className="mt-1 text-sm">{e.reason}</p>}
            {!brief && e.changes && e.changes.length > 0 && (
              <dl className="mt-1.5 grid gap-1 text-sm">
                {e.changes.map((c) => (
                  <div key={c.field} className="break-words">
                    <dt className="inline font-semibold">{c.field}: </dt>
                    <dd className="inline">
                      {c.from !== null && (
                        <>
                          <span className="text-muted-foreground">{c.from}</span>
                          <span aria-label="became"> → </span>
                        </>
                      )}
                      {c.to ?? "Removed"}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
