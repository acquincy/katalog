"use client";

import { ArrowDownUp, Search, X } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Rail, SectionChips, sectionId } from "@/components/rail";
import { ProductCard } from "@/components/store/product-card";
import { categoryOf, isNew, isSoldOut, lowestPrice, sectionsOf } from "@/lib/catalog";
import type { Product, Shop } from "@/lib/types";

type Sort = "new" | "low" | "high";
const SORTS: { id: Sort; label: string }[] = [
  { id: "new", label: "Newest" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
];

const noop = () => () => {};
/** The time once on the client, so "New" badges do not flicker between server and browser. */
function useNow(): number | null {
  return useSyncExternalStore(noop, () => Date.now() - (Date.now() % 60_000), () => null);
}

/** sold out sinks to the end; otherwise newest first or by price */
function arrange(list: Product[], sort: Sort): Product[] {
  const sorted =
    sort === "new" ? list : [...list].sort((a, b) => (lowestPrice(a) - lowestPrice(b)) * (sort === "low" ? 1 : -1));
  return [...sorted.filter((p) => !isSoldOut(p)), ...sorted.filter(isSoldOut)];
}

/**
 * Everything below the shop's hero: search, a sort and the section bar, which
 * stick under the header; then one sliding row per section. A search, or a shop
 * with no sections, shows one grid instead.
 */
export function ShopBrowser({ shop, products }: { shop: Pick<Shop, "slug" | "name" | "sections">; products: Product[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("new");
  const now = useNow();
  const q = query.trim().toLowerCase();

  // the seller's sections in their order, leaving out empty ones; unsorted products go last
  const rows = useMemo(() => {
    const out = sectionsOf(shop, products)
      .filter((s) => s.products.length > 0)
      .map((s) => ({ name: s.name, products: arrange(s.products, sort) }));
    const loose = products.filter((p) => !categoryOf(p));
    if (out.length && loose.length) out.push({ name: "More", products: arrange(loose, sort) });
    return out;
  }, [shop, products, sort]);
  const names = useMemo(() => rows.map((r) => r.name), [rows]);

  const visible = useMemo(
    () =>
      arrange(
        products.filter(
          (p) =>
            q === "" ||
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            categoryOf(p).toLowerCase().includes(q),
        ),
        sort,
      ),
    [products, q, sort],
  );
  const asRows = q === "" && rows.length > 0;

  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-sm py-20 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-3xl bg-secondary text-3xl">🧺</div>
        <h2 className="mt-4 text-xl font-bold">New things are coming</h2>
        <p className="mt-1 text-muted-foreground">{shop.name} has not added any products yet. Check back soon.</p>
      </div>
    );
  }

  return (
    <section aria-label="Products" className="mt-5">
      {/* Search and categories stay reachable while the grid scrolls. */}
      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 -mx-4 bg-background/90 px-4 pt-2 pb-3 backdrop-blur-xl sm:-mx-5 sm:px-5 md:-mx-8 md:px-8">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search {shop.name}</span>
            <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${products.length} ${products.length === 1 ? "product" : "products"}`}
              enterKeyHint="search"
              className="h-11 w-full rounded-lg border border-border bg-card pr-10 pl-11 shadow-xs outline-none placeholder:text-muted-foreground focus:border-primary/50 focus:ring-3 focus:ring-ring/25 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="size-4" />
              </button>
            )}
          </label>
          <label className="relative grid size-11 shrink-0 place-items-center rounded-full bg-metal text-foreground/80 focus-within:ring-3 focus-within:ring-ring/25 sm:w-auto sm:px-4">
            <span className="sr-only">Sort</span>
            <span className="flex items-center gap-2 text-sm font-semibold">
              <ArrowDownUp className="size-[18px]" />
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
        {asRows && names.length > 1 && <SectionChips names={names} className="mt-3" />}
      </div>

      {visible.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-semibold">Nothing matches &ldquo;{query}&rdquo;</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-2 text-sm font-semibold text-primary"
          >
            Show everything
          </button>
        </div>
      ) : asRows ? (
        <div className="mt-3 flex flex-col gap-8">
          {rows.map((row, r) => (
            <section key={row.name} id={sectionId(row.name)} aria-label={row.name} className="scroll-mt-48">
              <h2 className="mb-3 flex items-baseline gap-2">
                <span className="text-xl font-extrabold tracking-tight">{row.name}</span>
                <span className="text-sm font-semibold text-muted-foreground tabular-nums">{row.products.length}</span>
              </h2>
              <Rail label={row.name}>
                {row.products.map((product, index) => (
                  <li key={product.id}>
                    <ProductCard
                      shop={shop}
                      product={product}
                      priority={r === 0 && index < 3}
                      fresh={now !== null && isNew(product, now)}
                    />
                  </li>
                ))}
              </Rail>
            </section>
          ))}
        </div>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8">
          {visible.map((product, index) => (
            <li key={product.id}>
              <ProductCard
                shop={shop}
                product={product}
                priority={index < 4}
                fresh={now !== null && isNew(product, now)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
