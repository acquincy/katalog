import { isSoldOut, lowestPrice } from "./catalog";
import type { Product } from "./types";

/**
 * The ways a list of products can be looked at, and the orders it can be put in. The
 * customer's shop and the seller's Products page use the same ones. GATE: IDEA-WP-22-16
 */
export const VIEWS = [
  { id: "swipe", label: "Swipe" },
  { id: "grid", label: "Grid" },
  { id: "list", label: "List" },
  { id: "large", label: "Large photos" },
] as const;
export type ProductView = (typeof VIEWS)[number]["id"];

/** Whose list it is, and the view it starts with until someone picks another. */
export type ViewPlace = "shop" | "seller";
export const FIRST_VIEW: Record<ViewPlace, ProductView> = { shop: "large", seller: "list" };

/** What was saved on this phone, or the first view when it is missing or not one we know. */
export function toView(saved: string | null | undefined, place: ViewPlace): ProductView {
  return VIEWS.find((v) => v.id === saved)?.id ?? FIRST_VIEW[place];
}

/** On a wide screen the swiping row is laid out as a grid, so there the two are one choice. */
export function viewsFor(wide: boolean) {
  return wide ? VIEWS.filter((v) => v.id !== "swipe") : [...VIEWS];
}
export function shownView(view: ProductView, wide: boolean): ProductView {
  return wide && view === "swipe" ? "grid" : view;
}

export const SORTS = [
  { id: "new", label: "Newest" },
  { id: "low", label: "Price: low to high" },
  { id: "high", label: "Price: high to low" },
] as const;
export type ProductSort = (typeof SORTS)[number]["id"];

/** Products arrive newest first. For customers, what is sold out sinks to the end. */
export function arrange(list: Product[], sort: ProductSort, sinkSoldOut = false): Product[] {
  const sorted =
    sort === "new" ? list : [...list].sort((a, b) => (lowestPrice(a) - lowestPrice(b)) * (sort === "low" ? 1 : -1));
  return sinkSoldOut ? [...sorted.filter((p) => !isSoldOut(p)), ...sorted.filter(isSoldOut)] : sorted;
}
