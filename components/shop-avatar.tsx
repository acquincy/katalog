import { initials, mediaPath } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** The shop's profile photo, or its initials on the cover colour until it has one. */
export function ShopAvatar({
  shop,
  src,
  className,
}: {
  shop: { name: string; logo?: string | null };
  /** a local preview (setup, settings) shown instead of the saved photo */
  src?: string | null;
  className?: string;
}) {
  const url = src ?? (shop.logo ? mediaPath(shop.logo) : null);
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-jacket font-heading font-bold text-jacket-foreground",
        className,
      )}
    >
      {url ? (
        // Plain <img>: the seller's own upload, already shrunk in the browser.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="size-full object-cover" />
      ) : (
        <span aria-hidden>{initials(shop.name || "?")}</span>
      )}
    </span>
  );
}
