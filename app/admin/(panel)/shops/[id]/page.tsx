import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActivityList } from "@/components/admin/activity-list";
import { Decide } from "@/components/admin/decide";
import { CARD_GRID, Flags, ItemCard } from "@/components/admin/item-card";
import { Empty, Panel, PanelSkeleton } from "@/components/admin/parts";
import { BackLink } from "@/components/back-link";
import { ShopAvatar } from "@/components/shop-avatar";
import { buttonVariants } from "@/components/ui/button";
import { toCard } from "@/lib/admin-view";
import { shopPath } from "@/lib/catalog";
import { formatPhone, whatsappLink } from "@/lib/phone";
import { getActivity, getAdminShops } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Shop" };

type Params = Promise<{ id: string }>;

export default function AdminShopPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <ShopRecordView params={params} />
    </Suspense>
  );
}

const DATE = new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" });

async function ShopRecordView({ params }: { params: Params }) {
  const [{ id }, { shops, now }, { entries }] = await Promise.all([params, getAdminShops(), getActivity()]);
  const item = shops.find((s) => s.id === id);
  if (!item) notFound();
  const { shop, products } = item;
  const history = entries.filter((e) => e.shop?.id === id);
  const newest = [...products].sort((a, b) => b.product.updated_at.localeCompare(a.product.updated_at));

  const facts = [
    ["WhatsApp", <a key="wa" href={whatsappLink(shop.phone)} target="_blank" rel="noreferrer" className="text-primary underline-offset-4 hover:underline">{formatPhone(shop.phone)}</a>],
    ["Location", shop.location || "None"],
    ["Opened", DATE.format(new Date(shop.created_at))],
    ["Products", `${products.filter((p) => p.live).length} live of ${products.length}`],
    ...(shop.former_slugs?.length ? [["Was", shop.former_slugs.map((s) => `@${s}`).join(", ")]] : []),
  ] as [string, React.ReactNode][];

  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/admin/shops" />
      <section className="sticker rounded-xl bg-card p-4 md:p-6">
        <div className="flex items-center gap-4">
          <ShopAvatar shop={shop} className="size-16 text-xl md:size-20" />
          <div className="min-w-0 flex-1">
            <h1 className="text-lg leading-tight font-extrabold tracking-[-0.03em] break-words md:text-2xl">{shop.name}</h1>
            <p className="truncate text-muted-foreground">@{shop.slug}</p>
          </div>
        </div>
        {shop.tagline && <p className="mt-4 text-[15px] break-words whitespace-pre-line">{shop.tagline}</p>}
        <dl className="mt-4 grid gap-x-6 gap-y-3 text-[15px] sm:grid-cols-2 lg:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-[13px] font-semibold text-muted-foreground">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
        {item.takenDown && (
          <p className="mt-4 text-[15px]">
            <span className="font-semibold">Taken down:</span> {item.takenDown.reason}
            {item.editedSince && <span className="mt-1 block font-semibold text-primary">The seller has edited it since.</span>}
          </p>
        )}
        <Flags flags={item.flags} className="mt-4" />
        <div className="mt-5 flex flex-wrap items-center gap-2.5 pb-[3px]">
          <Decide
            key={item.fingerprint}
            target={{ kind: "shop", id: item.id, fingerprint: item.fingerprint }}
            name={shop.name}
            takenDown={item.takenDown !== null}
            waiting={item.needsReview}
          />
          {item.live && (
            <a href={shopPath(shop)} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "silver", size: "touch-sm" })}>
              View shop
            </a>
          )}
        </div>
      </section>

      {newest.length > 0 && (
        <div className={CARD_GRID}>
          {newest.map((p) => (
            <ItemCard key={`${p.id}-${p.fingerprint}`} card={toCard(p)} showShop={false} />
          ))}
        </div>
      )}

      <Panel title="Activity">
        {history.length === 0 ? <Empty>No changes recorded yet</Empty> : <ActivityList entries={history.slice(0, 50)} now={now} />}
      </Panel>
    </div>
  );
}
