"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search, Share2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { setProductActive, setProductPrice } from "@/app/actions";
import { ItemNo, PriceTag, Stamp } from "@/components/catalogue";
import { MoneyInput } from "@/components/money-input";
import { ProductImage } from "@/components/product-image";
import { ShareDrawer } from "@/components/share-sheet";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { isSoldOut, priceLabel, productShareTarget, stockLabel } from "@/lib/catalog";
import { koboToInput } from "@/lib/money";
import type { Product, Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

type Filter = "all" | "live" | "hidden" | "sold-out";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "hidden", label: "Hidden" },
  { id: "sold-out", label: "Sold out" },
];

function matches(product: Product, filter: Filter): boolean {
  if (filter === "live") return product.is_active;
  if (filter === "hidden") return !product.is_active;
  if (filter === "sold-out") return isSoldOut(product);
  return true;
}

export function ProductList({
  shop,
  products,
  origin,
  justAdded,
  show,
}: {
  shop: Shop;
  products: Product[];
  origin: string;
  /** id of a product that was created a moment ago: offer to share it straight away */
  justAdded?: string;
  /** which filter to open on: all, live, hidden or sold-out */
  show?: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(FILTERS.find((f) => f.id === show)?.id ?? "all");
  const [sharing, setSharing] = useState<string | null>(justAdded ?? null);
  const [pricing, setPricing] = useState<Product | null>(null);
  const [price, setPrice] = useState("");
  const [pending, start] = useTransition();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) => matches(p, filter) && (q === "" || p.name.toLowerCase().includes(q) || p.code.toLowerCase() === q),
    );
  }, [products, query, filter]);

  const shareProduct = products.find((p) => p.id === sharing) ?? null;

  function toggle(product: Product, active: boolean) {
    start(async () => {
      const result = await setProductActive(product.id, active);
      if (!result.ok) toast.error(result.error);
      else toast.success(active ? `${product.name} is live` : `${product.name} is hidden from your shop`);
    });
  }

  function savePrice() {
    if (!pricing) return;
    const product = pricing;
    start(async () => {
      const result = await setProductPrice(product.id, price);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`Price updated to ₦${price}`);
      setPricing(null);
    });
  }

  if (products.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border-2 border-dashed border-input bg-card/70 p-8 text-center">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-tag text-tag-foreground">
          <Plus className="size-7" />
        </div>
        <h2 className="text-xl font-bold">Page one is blank</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add a photo, a name and a price. It takes less than a minute.
        </p>
        <Link href="/products/new" className={cn(buttonVariants({ size: "touch" }), "mt-5 w-full")}>
          <Plus /> Add your first product
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="relative lg:w-80">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your products"
          aria-label="Search your products"
          className="pl-11"
        />
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="tablist">
        {FILTERS.map((f) => {
          const count = products.filter((p) => matches(p, f.id)).length;
          return (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "h-9 shrink-0 rounded-full border bg-card px-4 text-sm font-medium text-muted-foreground",
                filter === f.id && "border-foreground bg-foreground text-background",
              )}
            >
              {f.label} <span className="font-mono text-xs opacity-70">{count}</span>
            </button>
          );
        })}
      </div>
      </div>

      {visible.length === 0 && (
        <p className="py-10 text-center text-sm text-muted-foreground">Nothing matches that.</p>
      )}

      <ul className="grid gap-3 lg:grid-cols-2">
        {visible.map((product) => (
          <li
            key={product.id}
            className={cn(
              "overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10",
              product.id === justAdded && "ring-2 ring-tag",
            )}
          >
            <div className="flex gap-3 p-3">
              <Link href={`/products/${product.id}`} className="relative shrink-0">
                <ProductImage
                  image={product.images[0]}
                  name={product.name}
                  sizes="thumb"
                  className={cn("size-24 rounded-xl", !product.is_active && "opacity-45 grayscale")}
                />
                {(isSoldOut(product) || !product.is_active) && (
                  <Stamp className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                    {product.is_active ? "Sold out" : "Hidden"}
                  </Stamp>
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start gap-2">
                  <Link href={`/products/${product.id}`} className="block min-w-0 flex-1">
                    <ItemNo code={product.code} />
                    <p className="line-clamp-2 leading-snug font-semibold">{product.name}</p>
                  </Link>
                  <Switch
                    checked={product.is_active}
                    disabled={pending}
                    onCheckedChange={(checked) => toggle(product, checked)}
                    aria-label={`Show ${product.name} in your shop`}
                    className="mt-0.5 shrink-0"
                  />
                </div>
                <div className="mt-auto flex items-end justify-between gap-2 pt-1.5">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setPricing(product);
                        setPrice(koboToInput(product.price_kobo));
                      }}
                      className="flex items-center gap-1.5 rounded-lg transition-transform active:scale-95"
                      aria-label={`Change price of ${product.name}, now ${priceLabel(product)}`}
                    >
                      <PriceTag>{priceLabel(product)}</PriceTag>
                      <Pencil className="size-3.5 text-muted-foreground" />
                    </button>
                    <p
                      className={cn(
                        "mt-1 truncate text-xs text-muted-foreground",
                        isSoldOut(product) && "font-medium text-stamp",
                      )}
                    >
                      {stockLabel(product)}
                      {product.variants.length > 0 && ` · ${product.variants.length} options`}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="touch-sm"
                    className="shrink-0 px-3"
                    onClick={() => setSharing(product.id)}
                  >
                    <Share2 /> Share
                  </Button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <ShareDrawer
        target={shareProduct ? productShareTarget(shop, shareProduct, origin) : null}
        open={shareProduct !== null}
        heading={
          shareProduct && shareProduct.id === justAdded
            ? `${shareProduct.name} is live. Share it now`
            : undefined
        }
        onOpenChange={(open) => {
          if (open) return;
          setSharing(null);
          // Drop ?added=… so a refresh does not reopen the sheet.
          if (justAdded) router.replace("/products");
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
              {pricing.variants.some((v) => v.price_kobo !== null) && (
                <p className="text-xs text-muted-foreground">
                  Options with their own price keep it. Open the product to change those.
                </p>
              )}
              <Button type="submit" size="touch" disabled={pending}>
                Save price
              </Button>
            </form>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
