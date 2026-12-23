import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import { TearLine } from "@/components/catalogue";
import { CountStep } from "@/components/count-step";
import { ProductImage } from "@/components/product-image";
import { CartView } from "@/components/store/cart-view";
import { PoweredBy, ShopMissing, ShopTheme, StoreBar, StoreSkeleton } from "@/components/store/store-header";
import { buttonVariants } from "@/components/ui/button";
import { productPath, shopPath } from "@/lib/catalog";
import { cartTotal, decodeCart, resolveCart, type CartRow } from "@/lib/cart-link";
import { formatNaira } from "@/lib/money";
import { getOrigin } from "@/lib/server/origin";
import { getPublicShop } from "@/lib/server/store";
import type { PublicShop } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

type Params = Promise<{ slug: string }>;
type Search = Promise<{ items?: string | string[] }>;

export default function CartPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<StoreSkeleton />}>
      <Cart params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Cart({ params, searchParams }: { params: Params; searchParams: Search }) {
  const [{ slug }, { items }] = await Promise.all([params, searchParams]);
  const data = await getPublicShop(slug);
  if (!data) return <ShopMissing />;
  // an old username: forward to the shop's current one, picks and all
  if (data.shop.slug !== slug.toLowerCase()) {
    permanentRedirect(`/s/${data.shop.slug}/cart${typeof items === "string" ? `?items=${encodeURIComponent(items)}` : ""}`);
  }
  const { shop, products } = data;

  // A link sent in a chat carries the picks with it: show them as they were sent.
  const shared = typeof items === "string" ? items : null;
  if (shared !== null) {
    return (
      <ShopTheme shop={shop}>
        <StoreBar shop={shop} title="Cart" cart={false} />
        <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-10">
          <SharedCart shop={shop} rows={resolveCart(decodeCart(shared, products), products)} />
          <PoweredBy />
        </main>
      </ShopTheme>
    );
  }

  // Only the customer's own cart counts: a cart link is mostly opened by the seller it was sent to.
  const origin = await getOrigin();
  return (
    <ShopTheme shop={shop}>
      <CountStep slug={shop.slug} step="visit" />
      <StoreBar shop={shop} title="Cart" cart={false} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-36 sm:px-5 md:px-8 lg:pb-12">
        <CartView shop={shop} products={products} origin={origin} />
      </main>
    </ShopTheme>
  );
}

/** What the seller (or anyone with the link) sees: the picks, read-only. */
function SharedCart({ shop, rows }: { shop: PublicShop; rows: CartRow[] }) {
  if (rows.length === 0) {
    return (
      <div className="py-16 text-center">
        <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">Nothing to show</h1>
        <p className="mt-2 text-sm text-muted-foreground">The items in this link are no longer in the shop.</p>
        <Link href={shopPath(shop)} className={cn(buttonVariants({ size: "touch" }), "mt-6")}>
          Open {shop.name}
        </Link>
      </div>
    );
  }
  const count = rows.reduce((sum, r) => sum + r.line.qty, 0);
  return (
    <>
      <p className="text-[11px] font-bold tracking-[0.1em] text-primary uppercase">
        {count} {count === 1 ? "item" : "items"} picked
      </p>
      <h1 className="mt-1 text-[1.625rem] leading-tight font-extrabold tracking-[-0.045em]">Cart from {shop.name}</h1>
      <section className="receipt mt-4 mr-[3px]">
        <ul className="flex flex-col gap-3 p-4">
          {rows.map(({ line, product, variant, unit }) => (
            <li key={`${line.product_id}:${line.variant_id}`}>
              <Link href={productPath(shop, product)} className="flex items-center gap-3">
                <ProductImage image={product.images[0]} name={product.name} sizes="thumb" className="aspect-3/4 w-14 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-[15px] leading-snug font-bold">{product.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {variant ? `${variant.name} · ` : ""}
                    {line.qty} × {formatNaira(unit)}
                  </p>
                </div>
                <p className="font-semibold tabular-nums">{formatNaira(unit * line.qty)}</p>
              </Link>
            </li>
          ))}
        </ul>
        <TearLine />
        <div className="flex items-baseline justify-between p-4">
          <span className="text-sm font-semibold">Total</span>
          <span className="font-heading text-2xl font-bold tracking-[-0.03em] tabular-nums">{formatNaira(cartTotal(rows))}</span>
        </div>
      </section>
      <p className="mt-6 text-sm text-muted-foreground">Prices are today&apos;s prices in the shop.</p>
      <Link href={shopPath(shop)} className={cn(buttonVariants({ variant: "outline", size: "touch" }), "mt-5 w-[calc(100%-3px)]")}>
        Open {shop.name}
      </Link>
    </>
  );
}
