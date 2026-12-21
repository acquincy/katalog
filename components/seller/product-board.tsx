"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LayoutList, Pencil, Plus, Search, Send, Trash2, X } from "lucide-react";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, setProductActive, setProductPrice } from "@/app/actions";
import { PriceTag, Stamp } from "@/components/catalogue";
import { MoneyInput } from "@/components/money-input";
import { ProductImage } from "@/components/product-image";
import { Rail, SectionChips, sectionId } from "@/components/rail";
import { SectionsDrawer } from "@/components/seller/sections-drawer";
import { ShareDrawer } from "@/components/share-sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { categoryOf, isSoldOut, percentOff, priceLabel, productShareTarget, sectionsOf, wasPrice } from "@/lib/catalog";
import { koboToInput } from "@/lib/money";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The Products tab: sections of product cards, a search, and the Sections and Add buttons. */
export function ProductBoard({
  shop,
  products,
  origin,
  justAdded,
}: {
  shop: Shop;
  products: Product[];
  origin: string;
  /** a product created a moment ago: open its share sheet straight away */
  justAdded?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sharing, setSharing] = useState<string | null>(justAdded ?? null);
  const [pricing, setPricing] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [sectionsOpen, setSectionsOpen] = useState(false);
  const [pending, start] = useTransition();

  // Hide/show and delete change the card at once; the server catches up behind.
  const [list, apply] = useOptimistic(
    products,
    (current: Product[], change: { id: string; active?: boolean; gone?: boolean }) =>
      change.gone
        ? current.filter((p) => p.id !== change.id)
        : current.map((p) => (p.id === change.id ? { ...p, is_active: change.active ?? p.is_active } : p)),
  );

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => list.filter((p) => q === "" || p.name.toLowerCase().includes(q) || categoryOf(p).toLowerCase().includes(q)),
    [list, q],
  );
  const groups = useMemo(() => {
    const sections = sectionsOf(shop, shown);
    const loose = shown.filter((p) => !categoryOf(p));
    const out = sections
      .filter((s) => s.products.length > 0 || q === "")
      .map((s) => ({ name: s.name, products: s.products }));
    if (loose.length) out.push({ name: out.length ? "No section" : "", products: loose });
    return out;
  }, [shop, shown, q]);

  const chipNames = useMemo(() => groups.map((g) => g.name).filter(Boolean), [groups]);
  // sections slide sideways; a shop with none (or a search) is one plain grid
  const asRows = q === "" && chipNames.length > 0;

  const shareProduct = list.find((p) => p.id === sharing) ?? null;

  const tile = (product: Product) => (
    <ProductTile
      key={product.id}
      product={product}
      highlight={product.id === justAdded}
      busy={pending}
      onToggle={() => toggle(product)}
      onShare={() => setSharing(product.id)}
      onPrice={() => {
        setPricing(product);
        setPrice(koboToInput(product.price_kobo));
      }}
      onDelete={() => setDeleting(product)}
    />
  );

  function toggle(product: Product) {
    const active = !product.is_active;
    start(async () => {
      apply({ id: product.id, active });
      const result = await setProductActive(product.id, active);
      if (!result.ok) toast.error(result.error);
      else toast.success(active ? "Shown" : "Hidden", { description: product.name });
    });
  }

  function remove(product: Product) {
    start(async () => {
      apply({ id: product.id, gone: true });
      const result = await deleteProduct(product.id);
      if (!result.ok) toast.error(result.error);
      else toast.success("Deleted", { description: product.name });
    });
  }

  function savePrice() {
    if (!pricing) return;
    const product = pricing;
    start(async () => {
      const result = await setProductPrice(product.id, price);
      if (!result.ok) return void toast.error(result.error);
      toast.success(`Now ₦${price}`);
      setPricing(null);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search your products"
            className="h-12 w-full rounded-lg bg-card pr-10 pl-11 text-base shadow-soft ring-1 ring-foreground/5 outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSectionsOpen(true)}
          className="flex h-12 shrink-0 items-center gap-2 rounded-lg bg-metal px-4 text-sm font-bold transition-transform active:scale-95"
        >
          <LayoutList className="size-5" />
          Sections
        </button>
        <Link
          href="/products/new"
          aria-label="Add product"
          className="hidden size-12 shrink-0 place-items-center rounded-full bg-ink-sheen text-white transition-transform active:scale-95 sm:grid"
        >
          <Plus className="size-6" strokeWidth={2.6} />
        </Link>
      </div>
      {/* pinned under the Products/Share bar while the sections scroll */}
      {asRows && chipNames.length > 1 && (
        <div className="sticky top-[calc(9.25rem+env(safe-area-inset-top))] z-10 -mx-4 -mt-4 -mb-2 bg-background/85 px-4 py-2 backdrop-blur-xl sm:-mx-5 sm:px-5 md:-mx-8 md:px-8">
          <SectionChips names={chipNames} />
        </div>
      )}

      {list.length === 0 ? (
        <Link
          href="/products/new"
          className="group flex flex-col items-center rounded-3xl border-2 border-dashed border-primary/25 bg-secondary/40 px-6 py-12 text-center"
        >
          <span className="grid size-18 place-items-center rounded-full bg-linear-to-br from-[#8b5cf6] to-primary text-white shadow-[0_8px_21px_-10px_rgb(91_52_217/.36)] transition-transform group-active:scale-95">
            <Plus className="size-8" strokeWidth={2.6} />
          </span>
          <span className="mt-4 text-lg font-extrabold">Add your first product</span>
        </Link>
      ) : shown.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">No match for “{query}”</p>
      ) : asRows ? (
        groups.map((group) => (
          <section key={group.name || "all"} id={sectionId(group.name || "none")} className="scroll-mt-52">
            <h2 className="mb-3 flex items-baseline gap-2 px-1">
              <span className="text-lg font-extrabold tracking-tight">{group.name || "No section"}</span>
              <span className="text-sm font-semibold text-muted-foreground tabular-nums">{group.products.length}</span>
            </h2>
            {group.products.length === 0 ? (
              <button
                type="button"
                onClick={() => setSectionsOpen(true)}
                className="w-full rounded-3xl border-2 border-dashed border-border py-6 text-sm font-semibold text-muted-foreground"
              >
                Empty · add products
              </button>
            ) : (
              <Rail label={group.name || "No section"}>{group.products.map(tile)}</Rail>
            )}
          </section>
        ))
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{shown.map(tile)}</ul>
      )}

      {/* The raised add button, always in reach of a thumb */}
      <Link
        href="/products/new"
        aria-label="Add product"
        className="fixed right-5 bottom-[calc(1.25rem+env(safe-area-inset-bottom))] z-30 grid size-16 place-items-center rounded-xl bg-ink-sheen text-white ring-1 ring-white/10 shadow-[0_10px_24px_-10px_rgb(91_52_217/.41)] ring-4 ring-background transition-transform active:scale-95 sm:hidden"
      >
        <Plus className="size-7" strokeWidth={2.6} />
      </Link>

      <SectionsDrawer open={sectionsOpen} onOpenChange={setSectionsOpen} shop={shop} products={list} />

      <ShareDrawer
        target={shareProduct ? productShareTarget(shop, shareProduct, origin) : null}
        open={shareProduct !== null}
        heading={shareProduct && shareProduct.id === justAdded ? `${shareProduct.name} is live 🎉` : undefined}
        onOpenChange={(open) => {
          if (open) return;
          setSharing(null);
          // Drop ?added=… so a refresh does not reopen the sheet.
          if (justAdded) router.replace("/");
        }}
      />

      <Drawer open={pricing !== null} onOpenChange={(open) => !open && setPricing(null)} showSwipeHandle>
        <DrawerContent className="mx-auto max-w-lg">
          {pricing && (
            <form
              className="flex flex-col gap-4 p-4 pb-safe"
              onSubmit={(e) => {
                e.preventDefault();
                savePrice();
              }}
            >
              <DrawerHeader className="p-0">
                <DrawerTitle>New price</DrawerTitle>
                <DrawerDescription className="truncate">{pricing.name}</DrawerDescription>
              </DrawerHeader>
              <MoneyInput big value={price} onValueChange={setPrice} autoFocus aria-label="New price in naira" />
              <Button type="submit" size="touch" disabled={pending}>
                Save price
              </Button>
            </form>
          )}
        </DrawerContent>
      </Drawer>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Trash2 />
            </AlertDialogMedia>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Can’t be undone</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel size="touch-sm">Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              size="touch-sm"
              className="bg-destructive text-white shadow-none hover:bg-destructive/90"
              onClick={() => {
                if (deleting) remove(deleting);
                setDeleting(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProductTile({
  product,
  highlight,
  busy,
  onToggle,
  onShare,
  onPrice,
  onDelete,
}: {
  product: Product;
  highlight: boolean;
  busy: boolean;
  onToggle: () => void;
  onShare: () => void;
  onPrice: () => void;
  onDelete: () => void;
}) {
  const hidden = !product.is_active;
  const soldOut = isSoldOut(product);
  const off = percentOff(product);

  return (
    <li
      className={cn(
        "flex flex-col overflow-hidden rounded-3xl bg-card shadow-soft ring-1 ring-foreground/5 transition-shadow",
        highlight && "ring-2 ring-primary",
      )}
    >
      <div className="relative">
        <Link href={`/products/${product.id}`} aria-label={`Edit ${product.name}`} className="block overflow-hidden">
          <ProductImage
            image={product.images[0]}
            name={product.name}
            className="aspect-square w-full"
          />
        </Link>
        {/* hidden: the photo goes dark, and comes back when shown again */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-[#120a2a]/72 text-white backdrop-grayscale transition-opacity duration-500",
            hidden ? "opacity-100" : "opacity-0",
          )}
        >
          <EyeOff className="size-7" />
          <span className="text-xs font-bold tracking-wide uppercase">Hidden</span>
        </span>
        {hidden ? null : soldOut ? (
          <Stamp tone="dark" className="pointer-events-none absolute top-2.5 left-2.5">
            Sold out
          </Stamp>
        ) : (
          off && (
            <Stamp className="pointer-events-none absolute top-2.5 left-2.5 normal-case">-{off}%</Stamp>
          )
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={busy}
          aria-pressed={hidden}
          aria-label={hidden ? `Show ${product.name} in your shop` : `Hide ${product.name} from your shop`}
          className={cn(
            "absolute top-2 right-2 grid size-10 place-items-center rounded-full shadow-sm ring-1 transition-all active:scale-90",
            hidden
              ? "bg-white text-foreground ring-white"
              : "bg-card/90 text-primary ring-foreground/10 backdrop-blur hover:bg-card",
          )}
        >
          {hidden ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>

      <div className="flex flex-1 flex-col px-3 pt-2.5 pb-3">
        <Link href={`/products/${product.id}`} className="line-clamp-1 text-sm font-semibold">
          {product.name}
        </Link>
        <button
          type="button"
          onClick={onPrice}
          aria-label={`Change price of ${product.name}, now ${priceLabel(product)}`}
          className="mt-0.5 flex w-fit items-center gap-1.5 rounded-lg transition-transform active:scale-95"
        >
          <PriceTag was={wasPrice(product)}>{priceLabel(product)}</PriceTag>
          <Pencil className="size-3 shrink-0 text-muted-foreground" />
        </button>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onShare}
            aria-label={`Share ${product.name}`}
            className="grid h-10 place-items-center rounded-xl bg-secondary text-primary transition-transform active:scale-95"
          >
            <Send className="size-[18px]" />
          </button>
          <Link
            href={`/products/${product.id}`}
            aria-label={`Edit ${product.name}`}
            className="grid h-10 place-items-center rounded-xl bg-muted text-foreground transition-transform active:scale-95"
          >
            <Pencil className="size-[18px]" />
          </Link>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${product.name}`}
            className="grid h-10 place-items-center rounded-xl bg-destructive/10 text-destructive transition-transform active:scale-95"
          >
            <Trash2 className="size-[18px]" />
          </button>
        </div>
      </div>
    </li>
  );
}
