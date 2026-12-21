"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ellipsis, Eye, EyeOff, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, setProductActive, setProductPrice } from "@/app/actions";
import { Carousel } from "@/components/carousel";
import { MoneyInput } from "@/components/money-input";
import { ProductImage } from "@/components/product-image";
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
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The Products tab: large product cards in a row that swipes sideways.
 * GATE: IDEA-WP-22-5 - the Sticker design has no Sections row here; a product's
 * category is picked on its own form now, and the customer's shop still groups
 * by it. (The Add button lives beside the tabs, in home-tabs.tsx.)
 */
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
  const [sharing, setSharing] = useState<string | null>(justAdded ?? null);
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
        <Link
          href="/products/new"
          className="sticker group mr-[3px] mb-[3px] flex flex-col items-center rounded-xl bg-card px-6 py-12 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="grid size-14 place-items-center rounded-full bg-primary text-white transition-transform group-active:scale-95">
            <Plus className="size-7" strokeWidth={2.4} />
          </span>
          <span className="mt-4 font-heading text-base font-bold tracking-[-0.02em]">Add your first product</span>
        </Link>
      ) : (
        <Carousel
          label="Products"
          className="-mx-4 scroll-pl-4 px-4 sm:-mx-5 sm:scroll-pl-5 sm:px-5 md:mx-0 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:px-0 md:pr-[3px] lg:grid-cols-4"
        >
          {list.map((product) => (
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
          ))}
        </Carousel>
      )}

      <ShareDrawer
        target={shareProduct ? productShareTarget(shop, shareProduct, origin) : null}
        open={shareProduct !== null}
        heading={shareProduct && shareProduct.id === justAdded ? `${shareProduct.name} is live` : undefined}
        onOpenChange={(open) => {
          if (open) return;
          setSharing(null);
          // Drop ?added=… so a refresh does not reopen the sheet.
          if (justAdded) router.replace("/");
        }}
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
  const description = product.description.trim();

  return (
    <li
      className={cn(
        "sticker flex w-[262px] shrink-0 snap-start flex-col rounded-xl bg-card md:w-auto",
        // just added: the offset shadow turns violet until the share sheet is closed
        highlight && "shadow-[0_0_0_1.5px_var(--ink),3px_3px_0_1.5px_var(--primary)]",
      )}
    >
      {/* a tall photo; the price rides its bottom edge as a sticker */}
      <div className="relative aspect-2/3 rounded-t-xl border-b-[1.5px] border-ink bg-grape">
        <Link
          href={`/products/${product.id}`}
          aria-label={`Edit ${product.name}`}
          className="absolute inset-0 block overflow-hidden rounded-t-[11px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <ProductImage image={product.images[0]} name={product.name} className="size-full" />
        </Link>
        {/* hidden: the photo goes dark, and comes back when shown again */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-t-[11px] bg-ink/70 text-white transition-opacity duration-300",
            hidden ? "opacity-100" : "opacity-0",
          )}
        >
          <EyeOff className="size-7" />
          <span className="text-sm font-semibold">Hidden</span>
        </span>
        <button
          type="button"
          onClick={onToggle}
          disabled={busy}
          aria-pressed={hidden}
          aria-label={hidden ? `Show ${product.name} in your shop` : `Hide ${product.name} from your shop`}
          className="group/chip absolute top-[5px] left-[5px] grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className={CHIP}>
            {hidden ? <EyeOff className="size-4" strokeWidth={2.2} /> : <Eye className="size-4" strokeWidth={2.2} />}
          </span>
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`More for ${product.name}`}
            className="group/chip absolute top-[5px] right-[5px] grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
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
        <button
          type="button"
          onClick={onPrice}
          aria-label={`Change price of ${product.name}, now ${priceLabel(product)}`}
          className="ink-line absolute -bottom-[13px] left-3 flex h-7 -rotate-3 items-center rounded-full bg-lavender px-3 text-sm font-bold text-ink tabular-nums outline-none transition-transform after:absolute after:-inset-2 focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
        >
          {priceLabel(product)}
        </button>
        {soldOut && (
          <span className="pointer-events-none absolute right-3 -bottom-[13px] flex h-7 rotate-2 items-center rounded-full bg-ink px-[11px] text-[13px] font-semibold text-white">
            Sold out
          </span>
        )}
      </div>

      <Link href={`/products/${product.id}`} className="flex flex-col gap-1 px-3.5 pt-[22px] pb-3.5 outline-none">
        <span className="truncate text-[15px] leading-snug font-bold">{product.name}</span>
        <span className="line-clamp-2 min-h-[2.3rem] text-[13px] leading-[1.15rem] break-words text-muted-foreground">
          {description}
        </span>
      </Link>
    </li>
  );
}
