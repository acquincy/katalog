"use client";

import { ArrowDownUp, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Carousel } from "@/components/carousel";
import { ProductCard } from "@/components/store/product-card";
import { categoryOf, isSoldOut, lowestPrice, sectionsOf } from "@/lib/catalog";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

type Sort = "new" | "low" | "high";
const SORTS: { id: Sort; label: string }[] = [
  { id: "new", label: "Newest" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];

/** sold out sinks to the end; otherwise newest first or by price */
function arrange(list: Product[], sort: Sort): Product[] {
  const sorted =
    sort === "new" ? list : [...list].sort((a, b) => (lowestPrice(a) - lowestPrice(b)) * (sort === "low" ? 1 : -1));
  return [...sorted.filter((p) => !isSoldOut(p)), ...sorted.filter(isSoldOut)];
}

/**
 * Everything below the shop card: a search pill with a round sort button, a chip
 * per category ("All" first, with the number of products in brackets), and the
 * products as one row of large cards that swipes sideways. GATE: IDEA-WP-22-5
 */
export function ShopBrowser({ shop, products }: { shop: Pick<Shop, "slug" | "name" | "sections">; products: Product[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  /** the category chip picked; "" is All */
  const [picked, setPicked] = useState("");
  const q = query.trim().toLowerCase();

  // the shop's categories in the seller's order, leaving out empty ones
  const names = useMemo(
    () =>
      sectionsOf(shop, products)
        .filter((s) => s.products.length > 0)
        .map((s) => s.name),
    [shop, products],
  );
  const current = names.find((n) => n === picked) ?? "";

  const visible = useMemo(
    () =>
      arrange(
        products.filter(
          (p) =>
            (current === "" || categoryOf(p).toLowerCase() === current.toLowerCase()) &&
            (q === "" ||
              p.name.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              categoryOf(p).toLowerCase().includes(q)),
        ),
        sort,
      ),
    [products, q, sort, current],
  );

  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-sm py-16 text-center">
        <h2 className="text-lg font-extrabold tracking-[-0.03em]">New things are coming</h2>
        <p className="mt-2 text-sm text-muted-foreground">{shop.name} has not added any products yet. Check back soon.</p>
      </div>
    );
  }

  return (
    <section aria-label="Products" className="mt-4">
      <div className="flex gap-2 pr-[3px]">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search {shop.name}</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2.4}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            enterKeyHint="search"
            className="h-11 w-full rounded-full border-[1.5px] border-ink bg-card pr-11 pl-10 text-base outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-[0.5px] focus:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-0 grid size-11 -translate-y-1/2 place-items-center rounded-full text-ink outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-4" strokeWidth={2.4} />
            </button>
          )}
        </label>
        <label className="ink-line relative grid h-11 min-w-11 shrink-0 place-items-center rounded-full bg-card text-ink focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 sm:px-4">
          <span className="sr-only">Sort</span>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ArrowDownUp aria-hidden className="size-[18px]" strokeWidth={2.2} />
            <span className="hidden sm:inline">{SORTS.find((s) => s.id === sort)?.label}</span>
          </span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {names.length > 0 && (
        <div
          role="group"
          aria-label="Categories"
          className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 py-1 sm:-mx-5 sm:px-5 md:-mx-8 md:px-8"
        >
          {["", ...names].map((name) => {
            const on = name === current;
            return (
              <button
                key={name || "all"}
                type="button"
                aria-pressed={on}
                onClick={() => setPicked(name)}
                className={cn(
                  // 34px chips with a 44px tap area
                  "relative h-[34px] shrink-0 rounded-full px-3 text-[13px] font-semibold whitespace-nowrap outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-[5px] focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                  on ? "bg-ink text-white" : "ink-line bg-card text-ink",
                )}
              >
                {name || `All (${products.length})`}
              </button>
            );
          })}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-semibold">{q ? <>Nothing matches &ldquo;{query}&rdquo;</> : "Nothing here yet"}</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setPicked("");
            }}
            className="mt-2 text-sm font-semibold text-primary underline underline-offset-4"
          >
            Show everything
          </button>
        </div>
      ) : (
        <div className="mt-3">
          {/* key: a new search, sort or category starts the row from its first card */}
          <Carousel
            key={`${current}|${sort}|${q}`}
            label="Products"
            className="-mx-4 scroll-pl-4 px-4 sm:-mx-5 sm:scroll-pl-5 sm:px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:pr-[3px] lg:grid-cols-4"
          >
            {visible.map((product, index) => (
              <li key={product.id} className="w-[262px] shrink-0 snap-start md:w-auto">
                <ProductCard shop={shop} product={product} priority={index < 3} />
              </li>
            ))}
          </Carousel>
        </div>
      )}
    </section>
  );
}
