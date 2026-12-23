"use client";

import { useSyncExternalStore } from "react";
import { FIRST_VIEW, shownView, toView, viewsFor, type ProductView, type ViewPlace } from "./product-view";

const listeners = new Set<() => void>();
/** For when the browser will not keep anything: the choice lasts until the page is closed. */
const unsaved = new Map<ViewPlace, ProductView>();
/** Each place is remembered by itself, on this phone only. */
const keyFor = (place: ViewPlace) => `katalog:view:${place}`;

function read(place: ViewPlace): ProductView {
  const held = unsaved.get(place);
  if (held) return held;
  try {
    return toView(window.localStorage.getItem(keyFor(place)), place);
  } catch {
    return FIRST_VIEW[place];
  }
}

function save(place: ViewPlace, view: ProductView) {
  try {
    window.localStorage.setItem(keyFor(place), view);
    unsaved.delete(place);
  } catch {
    unsaved.set(place, view);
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

const WIDE = "(min-width: 768px)";
function onWidth(listener: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

/** `view` is what to lay out; `shown` is what to call it on this screen. */
export function useProductView(place: ViewPlace) {
  const view = useSyncExternalStore(subscribe, () => read(place), () => FIRST_VIEW[place]);
  const wide = useSyncExternalStore(onWidth, () => window.matchMedia(WIDE).matches, () => false);
  return {
    view,
    shown: shownView(view, wide),
    options: viewsFor(wide),
    setView: (next: ProductView) => save(place, next),
  };
}
