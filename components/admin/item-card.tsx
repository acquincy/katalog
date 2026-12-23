import Link from "next/link";
import { CircleAlert, Eye } from "lucide-react";
import { Decide } from "@/components/admin/decide";
import { ProductImage } from "@/components/product-image";
import type { AdminCard } from "@/lib/admin-view";
import type { Flag } from "@/lib/content-check";
import { cn } from "@/lib/utils";

/** Why something was flagged. Red with a warning sign: likely breaks the terms. Lavender: worth a look. */
export function Flags({ flags, className }: { flags: Flag[]; className?: string }) {
  if (flags.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)}>
      {flags.map((f) => {
        const Icon = f.level === "high" ? CircleAlert : Eye;
        return (
          <li
            key={f.rule}
            className={cn(
              "inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] leading-tight font-semibold",
              f.level === "high" ? "bg-destructive text-white" : "bg-lavender text-ink",
            )}
          >
            <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.4} />
            <span className="min-w-0 break-words">
              {f.label}: {f.found}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** One shop or product: every photo, what it says, why it was flagged, and what to do. */
export function ItemCard({ card, showShop = true }: { card: AdminCard; showShop?: boolean }) {
  const state = card.reason ? "Taken down" : card.hidden ? "Hidden by seller" : null;
  return (
    <article className="sticker flex min-w-0 flex-col overflow-hidden rounded-xl bg-card">
      <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto border-b-[1.5px] border-ink bg-muted" tabIndex={card.photos.length > 1 ? 0 : undefined}>
        {(card.photos.length ? card.photos : [null]).map((photo, i, all) => (
          <div key={photo ?? "none"} className={cn("relative shrink-0 snap-start", all.length > 1 ? "w-[86%]" : "w-full")}>
            <ProductImage image={photo} name={card.title} sizes="card" className="aspect-[4/3] w-full" />
            {all.length > 1 && (
              <span className="absolute right-2 bottom-2 rounded-full bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">
                {i + 1}/{all.length}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 font-sans text-base leading-snug font-bold tracking-[-0.01em] break-words">{card.title}</h3>
            {state && <span className="mt-0.5 shrink-0 rounded-full bg-ink px-2 py-0.5 text-xs font-semibold text-white">{state}</span>}
          </div>
          <p className="text-sm text-muted-foreground">{card.line}</p>
          {showShop && (
            <Link href={`/admin/shops/${card.shopId}`} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {card.kind === "shop" ? "Open shop record" : card.shopName}
            </Link>
          )}
        </div>
        {card.text && <p className="line-clamp-4 text-sm leading-relaxed break-words whitespace-pre-line">{card.text}</p>}
        {card.reason && (
          <p className="text-sm">
            <span className="font-semibold">Reason:</span> {card.reason}
            {card.editedSince && <span className="mt-1 block font-semibold text-primary">The seller has edited it since.</span>}
          </p>
        )}
        <Flags flags={card.flags} />
        <div className="mt-auto pt-1 pb-[3px]">
          <Decide
            target={{ kind: card.kind, id: card.id, fingerprint: card.fingerprint }}
            name={card.title}
            takenDown={card.reason !== null}
            waiting={card.waiting}
          />
        </div>
      </div>
    </article>
  );
}

export const CARD_GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
