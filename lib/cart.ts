"use client";

import { useSyncExternalStore } from "react";

import type { CartLine } from "./cart-link";
import { count as countStep } from "./count";

/**
 * The customer's cart lives in their own browser (no login, no account) and
 * never reaches the server; only that something was added is counted (lib/count.ts). Prices are not stored here: they always come
 * from the catalogue.
 */
export type { CartLine };

const EMPTY: CartLine[] = [];
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string | null; lines: CartLine[] }>();

const cartKey = (slug: string) => `katalog:cart:${slug}`;

function parse(raw: string | null): CartLine[] {
  if (!raw) return EMPTY;
  try {
    const value = JSON.parse(raw) as CartLine[];
    return Array.isArray(value) ? value.filter((l) => l && typeof l.product_id === "string" && l.qty > 0) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function snapshot(slug: string): CartLine[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(cartKey(slug));
  } catch {
    // private mode: the cart just does not persist
  }
  const hit = cache.get(slug);
  if (hit && hit.raw === raw) return hit.lines;
  const lines = parse(raw);
  cache.set(slug, { raw, lines });
  return lines;
}

function write(slug: string, lines: CartLine[]) {
  try {
    window.localStorage.setItem(cartKey(slug), JSON.stringify(lines));
  } catch {
    cache.set(slug, { raw: null, lines });
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const same = (a: CartLine, productId: string, variantId: string | null) =>
  a.product_id === productId && a.variant_id === variantId;

export function useCart(slug: string) {
  const lines = useSyncExternalStore(
    subscribe,
    () => snapshot(slug),
    () => EMPTY,
  );
  return {
    lines,
    count: lines.reduce((sum, l) => sum + l.qty, 0),
    add(productId: string, variantId: string | null, qty: number) {
      countStep(slug, "cart");
      const current = snapshot(slug);
      const existing = current.find((l) => same(l, productId, variantId));
      write(
        slug,
        existing
          ? current.map((l) => (l === existing ? { ...l, qty: Math.min(99, l.qty + qty) } : l))
          : [...current, { product_id: productId, variant_id: variantId, qty }],
      );
    },
    setQty(productId: string, variantId: string | null, qty: number) {
      const current = snapshot(slug);
      write(
        slug,
        qty <= 0
          ? current.filter((l) => !same(l, productId, variantId))
          : current.map((l) => (same(l, productId, variantId) ? { ...l, qty: Math.min(99, qty) } : l)),
      );
    },
    clear() {
      write(slug, []);
    },
  };
}
