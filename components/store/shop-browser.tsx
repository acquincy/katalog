"use client";

import { Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { ProductList, SortSelect, ViewSelect, itemClass } from "@/components/product-list";
import { ProductCard } from "@/components/store/product-card";
import { Button } from "@/components/ui/button";
import { categoryOf, sectionsOf } from "@/lib/catalog";
import { arrange, type ProductSort } from "@/lib/product-view";
import type { Product, Shop } from "@/lib/types";
import { useProductView } from "@/lib/use-product-view";
import { cn } from "@/lib/utils";

/**
 * Everything below the shop card: a small search pill that opens up while it is used,
 * the View and Sort buttons, a chip per category ("All" first, with the number of
 * products in brackets), and the products in the view the customer picked.
 * GATE: IDEA-WP-22-5, IDEA-WP-22-16
 */
export function ShopBrowser({ shop, products }: { shop: Pick<Shop, "slug" | "name" | "sections">; products: Product[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<ProductSort>("new");
  /** the category chip picked; "" is All */
  const [picked, setPicked] = useState("");
  const { view, shown, options, setView } = useProductView("shop");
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
        true,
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
    <section aria-label="Products" className="mt-3 md:mt-5">
      <div className="flex items-center gap-2">
        <h2 className="mr-auto hidden font-sans text-[22px] font-bold tracking-[-0.025em] md:block">In the shop</h2>
        {/* small until it is used, then as wide as the row allows */}
        <label
          className={cn(
            "relative mr-auto min-w-0 flex-1 transition-[max-width] duration-300 ease-out focus-within:max-w-full motion-reduce:transition-none md:mr-0 md:max-w-52 md:focus-within:max-w-80",
            query ? "max-w-full md:max-w-80" : "max-w-[148px]",
          )}
        >
          <span className="sr-only">Search {shop.name}</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2.4}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            enterKeyHint="search"
            className="h-10 w-full rounded-full border-[1.5px] border-ink bg-card pr-3 pl-9 text-base outline-none placeholder:text-muted-foreground focus:border-ring focus:ring-[0.5px] focus:ring-ring not-placeholder-shown:pr-11 [&::-webkit-search-cancel-button]:hidden"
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
        <ViewSelect shown={shown} options={options} onChange={setView} />
        <SortSelect sort={sort} onChange={setSort} />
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
                  on ? "bg-ink text-white" : "ink-line bg-card text-ink hover:bg-secondary",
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
          <Button
            type="button"
            variant="outline"
            size="touch-sm"
            className="mt-3"
            onClick={() => {
              setQuery("");
              setPicked("");
            }}
          >
            Show everything
          </Button>
        </div>
      ) : (
        <div className="mt-3">
          <ProductList view={view} turn={`${current}|${sort}|${q}`}>
            {visible.map((product, index) => (
              <li key={product.id} className={itemClass(view)}>
                <ProductCard shop={shop} product={product} view={view} priority={index < (view === "list" ? 6 : view === "large" ? 2 : 3)} />
              </li>
            ))}
          </ProductList>
        </div>
      )}
    </section>
  );
}
