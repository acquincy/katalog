"use client";

import { Check, ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { saveSections } from "@/app/actions";
import { ProductImage } from "@/components/product-image";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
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
  return { rows, assign, open: rows[0]?.key ?? null };
}

/**
 * Make sections, put them in order and fill them with products. Nothing is
 * saved until Save, so the seller can try things out.
 */
export function SectionsDrawer({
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
  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent className="mx-auto max-h-[92dvh] max-w-lg">
        {/* mounted fresh on every open, so it starts from what is saved */}
        {open && <SectionsEditor shop={shop} products={products} onDone={() => onOpenChange(false)} />}
      </DrawerContent>
    </Drawer>
  );
}

function SectionsEditor({ shop, products, onDone }: { shop: Shop; products: Product[]; onDone: () => void }) {
  const [state] = useState(() => initial(shop, products));
  const [rows, setRows] = useState<Row[]>(state.rows);
  const [assign, setAssign] = useState<Record<string, string>>(state.assign);
  const [expanded, setExpanded] = useState<string | null>(state.open);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();

  function add() {
    const name = draft.replace(/\s+/g, " ").trim();
    if (!name) return;
    if (rows.some((r) => r.name.toLowerCase() === name.toLowerCase())) return void toast.error("Already added");
    const row = { key: newKey(), name: name.slice(0, 30) };
    setRows((r) => [...r, row]);
    setExpanded(row.key);
    setDraft("");
  }

  function move(index: number, by: number) {
    setRows((r) => {
      const next = [...r];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });
  }

  function drop(key: string) {
    setRows((r) => r.filter((row) => row.key !== key));
    setAssign((a) => Object.fromEntries(Object.entries(a).map(([id, k]) => [id, k === key ? "" : k])));
  }

  function save() {
    const names = rows.map((r) => r.name.trim()).filter(Boolean);
    const byKey = new Map(rows.map((r) => [r.key, r.name.trim()]));
    const out = Object.fromEntries(Object.entries(assign).map(([id, key]) => [id, byKey.get(key) ?? ""]));
    start(async () => {
      const result = await saveSections(names, out);
      if (!result.ok) return void toast.error(result.error);
      toast.success("Saved");
      onDone();
    });
  }

  return (
    <div className="flex min-h-0 flex-col">
      <DrawerHeader className="pb-2">
        <DrawerTitle className="text-xl font-extrabold">Sections</DrawerTitle>
      </DrawerHeader>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={30}
            placeholder="New section, e.g. Shoes"
            aria-label="New section name"
            className="h-12 min-w-0 flex-1 rounded-2xl bg-secondary/70 px-4 text-base outline-none placeholder:text-muted-foreground focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-primary"
          />
          <Button type="submit" size="touch-sm" className="h-12 rounded-2xl px-4" disabled={!draft.trim()}>
            <Plus /> Add
          </Button>
        </form>

        {rows.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">Dresses, Shoes, New in…</p>
        )}

        <ol className="mt-4 flex flex-col gap-2.5">
          {rows.map((row, index) => {
            const count = Object.values(assign).filter((k) => k === row.key).length;
            const isOpen = expanded === row.key;
            return (
              <li key={row.key} className="overflow-hidden rounded-3xl bg-card ring-1 ring-foreground/8">
                <div className="flex items-center gap-1 p-2">
                  <div className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => move(index, -1)}
                      disabled={index === 0}
                      aria-label={`Move ${row.name} up`}
                      className="grid h-6 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-25"
                    >
                      <ChevronUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === rows.length - 1}
                      aria-label={`Move ${row.name} down`}
                      className="grid h-6 w-8 place-items-center rounded-lg text-muted-foreground hover:bg-muted disabled:opacity-25"
                    >
                      <ChevronDown className="size-4" />
                    </button>
                  </div>
                  <input
                    value={row.name}
                    onChange={(e) =>
                      setRows((r) => r.map((x) => (x.key === row.key ? { ...x, name: e.target.value.slice(0, 30) } : x)))
                    }
                    aria-label="Section name"
                    className="h-10 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-base font-bold outline-none focus-visible:bg-secondary/60"
                  />
                  <button
                    type="button"
                    onClick={() => setExpanded(isOpen ? null : row.key)}
                    aria-expanded={isOpen}
                    className={cn(
                      "flex h-9 shrink-0 items-center gap-1 rounded-lg px-3 text-sm font-bold tabular-nums transition-colors",
                      isOpen ? "bg-primary text-primary-foreground" : "bg-secondary text-primary",
                    )}
                  >
                    {count} <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
                  </button>
                  <button
                    type="button"
                    onClick={() => drop(row.key)}
                    aria-label={`Delete section ${row.name}`}
                    className="grid size-9 shrink-0 place-items-center rounded-lg text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>

                {isOpen && (
                  <div className="grid grid-cols-4 gap-2 border-t border-dashed px-3 pt-3 pb-3 sm:grid-cols-5">
                    {products.map((p) => {
                      const inHere = assign[p.id] === row.key;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          aria-pressed={inHere}
                          onClick={() => setAssign((a) => ({ ...a, [p.id]: inHere ? "" : row.key }))}
                          className="flex min-w-0 flex-col items-center gap-1 text-[11px] font-medium"
                        >
                          <span
                            className={cn(
                              "relative block w-full overflow-hidden rounded-2xl ring-2 transition-all",
                              inHere ? "ring-primary" : "ring-transparent opacity-60",
                            )}
                          >
                            <ProductImage image={p.images[0]} name={p.name} sizes="thumb" className="aspect-square w-full" />
                            {inHere && (
                              <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-primary text-white">
                                <Check className="size-3" strokeWidth={3} />
                              </span>
                            )}
                          </span>
                          <span className="line-clamp-1 w-full text-center">{p.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="border-t bg-card p-4 pb-safe">
        <Button size="touch" className="w-full" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save sections"}
        </Button>
      </div>
    </div>
  );
}
