"use client";

import { ArrowDownUp, ChevronDown, GalleryHorizontal, LayoutGrid, RectangleVertical, Rows3, type LucideIcon } from "lucide-react";
import { Carousel } from "@/components/carousel";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { SORTS, VIEWS, type ProductSort, type ProductView } from "@/lib/product-view";
import { cn } from "@/lib/utils";

/*
 * Lists of products that can be looked at in several ways, with the two round buttons
 * that change them. Shared by the customer's shop and the seller's Products page.
 * GATE: IDEA-WP-22-16
 */

const LISTS: Record<Exclude<ProductView, "swipe">, string> = {
  grid: "grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-3 md:gap-x-6 md:gap-y-9 lg:grid-cols-4",
  list: "grid gap-2.5 md:grid-cols-2 md:gap-4",
  large: "grid gap-8 md:grid-cols-2 md:gap-x-6 md:gap-y-10",
};

/** The class each <li> needs in this view. */
export const itemClass = (view: ProductView) => (view === "swipe" ? "w-[248px] shrink-0 snap-start md:w-auto" : "min-w-0");

/** The products, one <li> each. A new `turn` (search, sort, category) starts the swiping row from its first card. */
export function ProductList({ view, turn, children }: { view: ProductView; turn?: string; children: React.ReactNode }) {
  if (view === "swipe") {
    return (
      <Carousel
        key={turn}
        label="Products"
        className="-mx-4 scroll-pl-4 px-4 sm:-mx-5 sm:scroll-pl-5 sm:px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-x-6 md:gap-y-9 md:overflow-visible md:px-0 lg:grid-cols-4"
      >
        {children}
      </Carousel>
    );
  }
  return (
    <ul aria-label="Products" className={LISTS[view]}>
      {children}
    </ul>
  );
}

/* ---------- the two buttons ---------- */

const VIEW_ICONS: Record<ProductView, LucideIcon> = {
  swipe: GalleryHorizontal,
  grid: LayoutGrid,
  list: Rows3,
  large: RectangleVertical,
};

const TRIGGER =
  "group/select ink-line flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-card text-sm font-semibold text-ink outline-none transition-transform hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95 data-popup-open:bg-secondary sm:px-4";

/** Round with an icon on a phone; with its name beside it where there is room. */
function Trigger({ label, icon: Icon, name }: { label: string; icon: LucideIcon; name: string }) {
  return (
    <SelectTrigger aria-label={`${label}: ${name}`} className={TRIGGER}>
      <Icon aria-hidden className="size-[18px]" strokeWidth={2.2} />
      <span className="hidden sm:inline">{name}</span>
      <ChevronDown
        aria-hidden
        className="hidden size-4 transition-transform group-data-popup-open/select:rotate-180 sm:block"
        strokeWidth={2.2}
      />
    </SelectTrigger>
  );
}

export function ViewSelect({
  shown,
  options,
  onChange,
}: {
  shown: ProductView;
  options: readonly { id: ProductView; label: string }[];
  onChange: (view: ProductView) => void;
}) {
  return (
    <Select value={shown} onValueChange={(next) => next && onChange(next as ProductView)}>
      <Trigger label="View" icon={VIEW_ICONS[shown]} name={VIEWS.find((v) => v.id === shown)?.label ?? ""} />
      <SelectContent align="end">
        {options.map(({ id, label }) => {
          const Icon = VIEW_ICONS[id];
          return (
            <SelectItem key={id} value={id}>
              <span className="flex items-center gap-3">
                <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={2.2} />
                {label}
              </span>
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

export function SortSelect({ sort, onChange }: { sort: ProductSort; onChange: (sort: ProductSort) => void }) {
  return (
    <Select value={sort} onValueChange={(next) => next && onChange(next as ProductSort)}>
      <Trigger label="Sort" icon={ArrowDownUp} name={SORTS.find((s) => s.id === sort)?.label ?? ""} />
      <SelectContent align="end">
        {SORTS.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/* ---------- how a product's words sit in each view ---------- */

/** The name-and-price line: side by side on a big card, one under the other in a narrow grid. */
export const titleClass = (view: ProductView) =>
  cn(
    "flex leading-snug font-bold",
    view === "grid" ? "flex-col text-[15px] md:flex-row md:items-baseline md:justify-between md:gap-3 md:text-base" : "items-baseline justify-between gap-3",
    view === "large" ? "text-lg md:text-xl" : view === "swipe" && "text-base",
  );
