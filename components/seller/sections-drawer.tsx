"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import { toast } from "@/components/notice";
import { saveSections } from "@/app/actions";
import { ProductImage } from "@/components/product-image";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { categoryOf, sectionsOf } from "@/lib/catalog";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

type Row = { key: string; name: string };

let nextKey = 0;
const newKey = () => `s${nextKey++}`;

function initial(shop: Shop, products: Product[]) {
  const rows: Row[] = sectionsOf(shop, products).map((s) => ({ key: newKey(), name: s.name }));
  const assign: Record<string, string> = {};
  for (const p of products) {
    const name = categoryOf(p).toLowerCase();
    assign[p.id] = rows.find((r) => r.name.toLowerCase() === name)?.key ?? "";
  }
  return { rows, assign };
}

/**
 * The Sections popup: a plain list of section names, in the order they were
 * added, each with a delete and a plus. The plus shows the products not in that section yet;
 * a tap puts one in. There is no Save: closing updates the shop.
 */
export function SectionsPopup({
  open,
  onOpenChange,
  shop,
  products,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shop: Shop;
  products: Product[];
}) {
  // mounted fresh on every open, so it starts from what is saved
  return open ? <SectionsList shop={shop} products={products} onClose={() => onOpenChange(false)} /> : null;
}

function SectionsList({ shop, products, onClose }: { shop: Shop; products: Product[]; onClose: () => void }) {
  const [state] = useState(() => initial(shop, products));
  const [rows, setRows] = useState<Row[]>(state.rows);
  const [assign, setAssign] = useState<Record<string, string>>(state.assign);
  /** the section whose plus is open, showing products to add */
  const [picking, setPicking] = useState<string | null>(null);
  /** null until the floating plus is tapped */
  const [draft, setDraft] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();

  function add() {
    const name = (draft ?? "").replace(/\s+/g, " ").trim();
    if (!name) return setDraft(null);
    if (rows.some((r) => r.name.toLowerCase() === name.toLowerCase())) return void toast.error("Already added");
    const row = { key: newKey(), name: name.slice(0, 30) };
    setRows((r) => [...r, row]);
    setPicking(row.key);
    setDraft(null);
    setDirty(true);
  }

  // Android can hide the keyboard without the field losing focus: watch the screen grow back instead.
  const naming = draft !== null;
  useEffect(() => {
    const view = window.visualViewport;
    if (!naming || !view) return;
    let smallest = view.height;
    const onResize = () => {
      smallest = Math.min(smallest, view.height);
      if (view.height - smallest > 120) nameInput.current?.blur();
    };
    view.addEventListener("resize", onResize);
    return () => view.removeEventListener("resize", onResize);
  }, [naming]);

  /** The section goes; its products stay in the shop, in no section. */
  function drop(key: string) {
    setRows((r) => r.filter((row) => row.key !== key));
    setAssign((a) => Object.fromEntries(Object.entries(a).map(([id, k]) => [id, k === key ? "" : k])));
    if (picking === key) setPicking(null);
    setDirty(true);
  }

  /** Closing is saving: the shop is updated with whatever changed, then the popup goes. */
  function close() {
    if (pending) return;
    if (!dirty) return onClose();
    const names = rows.map((r) => r.name);
    const byKey = new Map(rows.map((r) => [r.key, r.name]));
    const out = Object.fromEntries(Object.entries(assign).map(([id, key]) => [id, byKey.get(key) ?? ""]));
    start(async () => {
      const result = await saveSections(names, out);
      if (!result.ok) return void toast.error(result.error);
      onClose();
    });
  }

  return (
    <Dialog open onOpenChange={(next) => !next && close()}>
      <DialogContent showCloseButton={false} className="flex max-h-[80dvh] flex-col overflow-visible gap-0 rounded-2xl p-0 sm:max-w-sm">
        <DialogTitle className="sr-only">Sections</DialogTitle>
        {/* the close button floats above the list, at its top right corner */}
        <button
          type="button"
          onClick={close}
          disabled={pending}
          aria-label="Close and update sections"
          className="absolute -top-12 right-0 grid size-10 place-items-center rounded-full bg-card text-foreground shadow-soft transition-transform active:scale-95 disabled:opacity-60"
        >
          <X className="size-4" />
        </button>

        {/* floating above the list on the left: the name of the popup, then the plus that starts a new section */}
        <div className="absolute -top-12 left-0 flex h-10 items-center gap-2.5 rounded-full bg-card pr-1 pl-4 shadow-soft">
          <span className="text-sm font-extrabold tracking-tight">Sections</span>
          <button
            type="button"
            onClick={() => {
              // put the bar on screen and focus it inside this same tap, so the phone keyboard comes straight up
              flushSync(() => setDraft(""));
              nameInput.current?.focus();
            }}
            aria-label="New section"
            className="grid size-8 place-items-center rounded-full bg-primary text-white shadow-[0_4px_12px_-4px_rgb(91_52_217/0.6)] transition-transform active:scale-90"
          >
            <Plus className="size-[18px]" strokeWidth={3} />
          </button>
        </div>

        {/* the plus: everything else blurs, and one bar asks for the name with the keyboard up */}
        {draft !== null && (
          <>
            <button
              type="button"
              aria-label="Cancel new section"
              tabIndex={-1}
              onClick={() => setDraft(null)}
              className="absolute -inset-[100vmax] z-10 cursor-default bg-[#0b0b10]/30 backdrop-blur-sm animate-in fade-in duration-150"
            />
            <form
              className="absolute inset-x-0 -top-14 z-20 flex h-12 items-center gap-2 rounded-full bg-card pr-1.5 pl-5 shadow-soft ring-2 ring-primary animate-in fade-in zoom-in-95 duration-150"
              onSubmit={(e) => {
                e.preventDefault();
                add();
              }}
            >
              <input
                ref={nameInput}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Escape") return;
                  e.stopPropagation();
                  setDraft(null);
                }}
                // the keyboard going away takes the bar with it (a typed name is kept)
                onBlur={add}
                maxLength={30}
                enterKeyHint="done"
                placeholder="Add section name"
                aria-label="Add section name"
                className="h-full min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-medium placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                // keep the field focused while this is pressed, so the tap adds instead of closing the bar
                onPointerDown={(e) => e.preventDefault()}
                disabled={!draft.trim()}
                aria-label="Add section"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white transition-transform active:scale-90 disabled:opacity-40"
              >
                <Plus className="size-[18px]" strokeWidth={3} />
              </button>
            </form>
          </>
        )}

        <ul className="min-h-0 flex-1 overflow-y-auto px-2 py-1">
          {rows.map((row) => {
            const outside = products.filter((p) => assign[p.id] !== row.key);
            const isPicking = picking === row.key;
            return (
              <li key={row.key} className="border-t border-foreground/6 first:border-t-0">
                <div className="flex h-11 items-center gap-2 pr-1 pl-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{row.name}</span>
                  <button
                    type="button"
                    onClick={() => drop(row.key)}
                    aria-label={`Delete section ${row.name}`}
                    className="grid size-7 shrink-0 place-items-center rounded-full bg-metal text-foreground transition-all active:scale-95"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPicking(isPicking ? null : row.key)}
                    aria-expanded={isPicking}
                    aria-label={`Add products to ${row.name}`}
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full transition-all active:scale-95",
                      isPicking ? "bg-ink-sheen text-white" : "bg-metal text-foreground",
                    )}
                  >
                    <Plus className={cn("size-3.5 transition-transform duration-200", isPicking && "rotate-45")} strokeWidth={2.6} />
                  </button>
                </div>

                {/* the plus: every product not in this section yet */}
                {isPicking && (
                  <div className="mx-1 mb-2 rounded-xl bg-secondary/50 p-2">
                    {outside.length === 0 ? (
                      <p className="py-2 text-center text-xs text-muted-foreground">
                        {products.length === 0 ? "No products yet" : "Every product is in here"}
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {outside.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              setAssign((a) => ({ ...a, [p.id]: row.key }));
                              setDirty(true);
                            }}
                            aria-label={`Add ${p.name} to ${row.name}`}
                            className="flex min-w-0 flex-col items-center gap-1 text-[11px] font-medium transition-transform active:scale-95"
                          >
                            <ProductImage image={p.images[0]} name={p.name} sizes="thumb" className="aspect-square w-full rounded-xl" />
                            <span className="line-clamp-1 w-full text-center">{p.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}

          {rows.length === 0 && (
            <li className="py-4 text-center text-sm text-muted-foreground">No sections yet</li>
          )}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
