"use client";

import { Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { CARD_GRID, ItemCard } from "@/components/admin/item-card";
import { Empty } from "@/components/admin/parts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AdminCard } from "@/lib/admin-view";

export type Show = "all" | "flagged" | "down" | "hidden";

const FILTERS: { key: Show; label: string; match: (c: AdminCard) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "flagged", label: "Flagged", match: (c) => c.flags.length > 0 },
  { key: "down", label: "Taken down", match: (c) => c.reason !== null },
  { key: "hidden", label: "Hidden by seller", match: (c) => c.hidden },
];
const PAGE = 30;

/** Every product on the site, with its photos: the place to look over what is being posted. */
export function BrowseProducts({ cards, initial }: { cards: AdminCard[]; initial: Show }) {
  const [show, setShow] = useState<Show>(initial);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const wanted = useDeferredValue(query).trim().toLowerCase();

  const { match } = FILTERS.find((f) => f.key === show)!;
  const found = cards.filter((c) => match(c) && (!wanted || `${c.title} ${c.text} ${c.line} ${c.shopName}`.toLowerCase().includes(wanted)));

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:w-72">
          <Search aria-hidden className="absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search products"
            placeholder="Search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            className="h-11 pl-10"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <Button
              key={f.key}
              size="chip"
              variant={show === f.key ? "ink" : "silver"}
              aria-pressed={show === f.key}
              onClick={() => {
                setShow(f.key);
                setLimit(PAGE);
              }}
            >
              {f.label} ({cards.filter(f.match).length})
            </Button>
          ))}
        </div>
      </div>
      {found.length === 0 ? (
        <Empty>No products here</Empty>
      ) : (
        <div className={CARD_GRID}>
          {found.slice(0, limit).map((card) => (
            <ItemCard key={`${card.id}-${card.fingerprint}`} card={card} />
          ))}
        </div>
      )}
      {found.length > limit && (
        <div className="mt-6 text-center">
          <Button variant="silver" size="touch-sm" onClick={() => setLimit(limit + PAGE)}>
            Show more
          </Button>
        </div>
      )}
    </>
  );
}
