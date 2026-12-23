import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import { ListSkeleton, PageHeader } from "@/components/seller/page-header";
import { ShareCard } from "@/components/share-sheet";
import { ShopAvatar } from "@/components/shop-avatar";
import { shopPath, shopShareTarget } from "@/lib/catalog";
import { getOrigin, isLocalOnly } from "@/lib/server/origin";
import { requireShopData } from "@/lib/server/session";
import { markLink } from "@/lib/source";

export const metadata: Metadata = { title: "Share" };

/** Behind the Share button on the seller's home: the QR card, filling the screen. GATE: IDEA-WP-22-15 */
export default function SharePage() {
  return (
    <>
      <PageHeader title="Share" back="/" />
      <Suspense fallback={<ListSkeleton rows={2} />}>
        <Share />
      </Suspense>
    </>
  );
}

async function Share() {
  const [{ shop, products }, origin] = await Promise.all([requireShopData(), getOrigin()]);
  // H keeps the code readable with the shop's photo over its middle.
  const qr = await QRCode.toDataURL(markLink(`${origin}${shopPath(shop)}`, "qr"), {
    width: 720,
    margin: 0,
    errorCorrectionLevel: "H",
    color: { dark: "#0b0b10", light: "#ffffff" },
  });

  return (
    <div className="mx-auto -mb-20 w-full max-w-md md:mb-0">
      <ShareCard
        target={shopShareTarget(shop, origin, products)}
        qr={qr}
        qrName={`${shop.slug}-qr.png`}
        name={shop.name}
        handle={`@${shop.slug}`}
        avatar={<ShopAvatar shop={shop} className="size-[58px] text-lg" />}
        note={isLocalOnly(origin) ? "Works for customers once you’re online" : undefined}
      />
    </div>
  );
}
