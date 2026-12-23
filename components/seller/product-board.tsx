"use client";

import Link from "next/link";
import { Ellipsis, Eye, EyeOff, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, setProductActive, setProductPrice } from "@/app/actions";
import { MoneyInput } from "@/components/money-input";
import { ProductImage } from "@/components/product-image";
import { ProductList, SortSelect, ViewSelect, itemClass, titleClass } from "@/components/product-list";
import { ShareDrawer } from "@/components/share-sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { isSoldOut, priceLabel, productShareTarget } from "@/lib/catalog";
import { koboToInput } from "@/lib/money";
import { arrange, type ProductSort, type ProductView } from "@/lib/product-view";
import type { Product, Shop } from "@/lib/types";
import { useProductView } from "@/lib/use-product-view";
import { cn } from "@/lib/utils";

/**
 * The Products page: the seller's products in the view they picked, the same four the
 * customer has, each with hide, price and the ⋯ menu. GATE: IDEA-WP-22-16
 * GATE: IDEA-WP-22-5 - the Sticker design has no Sections row here; a product's
 * category is picked on its own form now, and the customer's shop still groups
 * by it. (The Add button is in the page's header.)
 */
export function ProductBoard({
  shop,
  products,
  origin,
}: {
  shop: Shop;
  products: Product[];
  origin: string;
}) {
  const [sharing, setSharing] = useState<string | null>(null);
  const { view, shown, options, setView } = useProductView("seller");
  const [sort, setSort] = useState<ProductSort>("new");
  const [pricing, setPricing] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [deleting, setDeleting] = useState<Product | null>(null);
  const [pending, start] = useTransition();

  // Hide/show and delete change the card at once; the server catches up behind.
  const [list, apply] = useOptimistic(
    products,
    (current: Product[], change: { id: string; active?: boolean; gone?: boolean }) =>
      change.gone
        ? current.filter((p) => p.id !== change.id)
        : current.map((p) => (p.id === change.id ? { ...p, is_active: change.active ?? p.is_active } : p)),
  );

  const shareProduct = list.find((p) => p.id === sharing) ?? null;

  function toggle(product: Product) {
    const active = !product.is_active;
    start(async () => {
      apply({ id: product.id, active });
      const result = await setProductActive(product.id, active);
      if (!result.ok) toast.error(result.error);
    });
  }

  function remove(product: Product) {
    start(async () => {
      apply({ id: product.id, gone: true });
      const result = await deleteProduct(product.id);
      if (!result.ok) toast.error(result.error);
    });
  }

  function savePrice() {
    if (!pricing) return;
    const product = pricing;
    start(async () => {
      const result = await setProductPrice(product.id, price);
      if (!result.ok) return void toast.error(result.error);
      setPricing(null);
    });
  }

  return (
    <div>
      {list.length === 0 ? (
        <Link href="/products/new" className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {/* nothing yet: one coin where the first product goes, and room beside it */}
          <ul className="grid grid-cols-3 gap-3.5 md:gap-6">
            {[0, 1, 2].map((i) => (
              <li key={i}>
                <span
                  className={cn(
                    "grid aspect-3/4 place-items-center rounded-xl md:max-h-72 md:w-full",
                    i === 1 ? "bg-grape" : "border-[1.5px] border-dashed border-ink/45",
                  )}
                >
                  {i === 1 && (
                    <span className="coin grid size-14 place-items-center rounded-full bg-primary text-white">
                      <Plus className="size-7" strokeWidth={2.4} />
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <span className="mt-3 block text-center font-heading text-base font-bold tracking-[-0.02em]">Add your first product</span>
        </Link>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 md:mb-5">
            <p className="mr-auto text-sm font-semibold text-muted-foreground tabular-nums">
              {list.length} {list.length === 1 ? "product" : "products"}
            </p>
            <ViewSelect shown={shown} options={options} onChange={setView} />
            <SortSelect sort={sort} onChange={setSort} />
          </div>
          <ProductList view={view} turn={sort}>
            {arrange(list, sort).map((product) => (
              <ProductTile
                key={product.id}
                view={view}
                product={product}
                busy={pending}
                onToggle={() => toggle(product)}
                onShare={() => setSharing(product.id)}
                onPrice={() => {
                  setPricing(product);
                  setPrice(koboToInput(product.price_kobo));
                }}
                onDelete={() => setDeleting(product)}
              />
            ))}
          </ProductList>
        </>
      )}

      <ShareDrawer
        target={shareProduct ? productShareTarget(shop, shareProduct, origin) : null}
        open={shareProduct !== null}
        onOpenChange={(open) => !open && setSharing(null)}
      />

      <Dialog open={pricing !== null} onOpenChange={(open) => !open && setPricing(null)}>
        <DialogContent className="max-w-[21.25rem] p-4">
          {pricing && (
            <form
              className="flex flex-col gap-3.5"
              onSubmit={(e) => {
                e.preventDefault();
                savePrice();
              }}
            >
              <div className="pr-9">
                <DialogTitle className="text-base font-bold tracking-[-0.02em]">New price</DialogTitle>
                <DialogDescription className="mt-1 truncate">{pricing.name}</DialogDescription>
              </div>
              <MoneyInput value={price} onValueChange={setPrice} autoFocus aria-label="New price in naira" />
              <Button type="submit" size="touch" className="w-full" disabled={pending}>
                Save
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>Can’t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel size="touch-sm">Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="default"
              size="touch-sm"
              className="bg-destructive text-white hover:bg-destructive/90"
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

/** A round white chip on a photo, with the ink outline, inside a 44px tap area. */
const CHIP = "ink-line grid size-[34px] place-items-center rounded-full bg-card text-ink transition-transform group-active/chip:scale-90";

function ProductTile({
  product,
  view,
  busy,
  onToggle,
  onShare,
  onPrice,
  onDelete,
}: {
  product: Product;
  view: ProductView;
  busy: boolean;
  onToggle: () => void;
  onShare: () => void;
  onPrice: () => void;
  onDelete: () => void;
}) {
  const hidden = !product.is_active;
  const soldOut = isSoldOut(product);
  const description = product.description.trim();

  const list = view === "list";
  const chip =
    "group/chip grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring";

  const picture = (
    <>
      <Link
        href={`/products/${product.id}`}
        aria-label={`Edit ${product.name}`}
        className="absolute inset-0 block overflow-hidden rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <ProductImage image={product.images[0]} name={product.name} className="size-full" />
      </Link>
      {/* hidden: the photo goes dark, and comes back when shown again */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-[14px] bg-ink/70 text-white transition-opacity duration-300",
          hidden ? "opacity-100" : "opacity-0",
        )}
      >
        <EyeOff className={list ? "size-5" : "size-7"} />
        <span className={cn("font-semibold", list ? "text-xs" : "text-sm")}>Hidden</span>
      </span>
    </>
  );

  const eye = (
    <button
      type="button"
      onClick={onToggle}
      disabled={busy}
      aria-pressed={hidden}
      aria-label={hidden ? `Show ${product.name} in your shop` : `Hide ${product.name} from your shop`}
      className={cn(chip, !list && "absolute top-[5px] left-[5px]")}
    >
      <span className={CHIP}>
        {hidden ? <EyeOff className="size-4" strokeWidth={2.2} /> : <Eye className="size-4" strokeWidth={2.2} />}
      </span>
    </button>
  );

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`More for ${product.name}`} className={cn(chip, !list && "absolute top-[5px] right-[5px]")}>
        <span className={CHIP}>
          <Ellipsis className="size-[18px]" strokeWidth={2.6} />
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-44">
        <DropdownMenuItem onClick={onShare}>
          <Send /> Share
        </DropdownMenuItem>
        <DropdownMenuLinkItem render={<Link href={`/products/${product.id}`} />}>
          <Pencil /> Edit
        </DropdownMenuLinkItem>
        <DropdownMenuItem onClick={onDelete} className="text-destructive [&_svg]:text-destructive!">
          <Trash2 /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const name = (
    <Link href={`/products/${product.id}`} tabIndex={-1} className="max-w-full min-w-0 truncate outline-none">
      {product.name}
    </Link>
  );
  // tap the price to change it
  const price = (
    <button
      type="button"
      onClick={onPrice}
      aria-label={`Change price of ${product.name}, now ${priceLabel(product)}`}
      className="relative shrink-0 self-start rounded-md tabular-nums underline decoration-ink/35 decoration-[1.5px] underline-offset-4 outline-none after:absolute after:-inset-x-2 after:-inset-y-2.5 hover:decoration-ink focus-visible:ring-2 focus-visible:ring-ring"
    >
      {priceLabel(product)}
    </button>
  );
  /** just added: ringed in violet until the share sheet is closed */

  if (list) {
    return (
      <li className={itemClass(view)}>
        <div className="ink-line flex h-full items-center gap-3 rounded-[18px] bg-card p-2 pr-1.5">
          <div className="relative size-[84px] shrink-0 rounded-[14px] bg-grape md:size-24">{picture}</div>
          <div className="flex min-w-0 flex-1 flex-col gap-1 text-base leading-snug font-bold">
            {name}
            <span className="flex items-center gap-2.5 text-[15px]">
              {price}
              {soldOut && <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white">Sold out</span>}
            </span>
          </div>
          <div className="flex shrink-0">
            {eye}
            {menu}
          </div>
        </div>
      </li>
    );
  }

  return (
    <li className={itemClass(view)}>
      <div className={cn("flex h-full flex-col", view === "grid" ? "gap-2 md:gap-3" : "gap-3")}>
        <div className={cn("relative aspect-4/5 rounded-[14px] bg-grape", view === "large" && "md:aspect-square")}>
          {picture}
          {eye}
          {menu}
          {soldOut && (
            <span className="pointer-events-none absolute bottom-3 left-3 flex h-8 items-center rounded-full bg-ink px-3.5 text-sm font-semibold text-white">
              Sold out
            </span>
          )}
        </div>

        <div className="min-w-0">
          <div className={titleClass(view)}>
            {name}
            {price}
          </div>
          <p className={cn("mt-0.5 truncate text-[15px] text-muted-foreground", view === "grid" && "hidden md:block")}>{description}</p>
        </div>
      </div>
    </li>
  );
}
