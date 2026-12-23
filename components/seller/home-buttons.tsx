import Link from "next/link";
import { Package, Plus, Share2 } from "lucide-react";
import { StoreIcon } from "@/components/sticker";
import { cn } from "@/lib/utils";

function Tile({
  href,
  icon,
  label,
  count,
  newTab,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  count?: number;
  newTab?: boolean;
}) {
  return (
    <Link
      href={href}
      target={newTab ? "_blank" : undefined}
      className="key flex min-h-[116px] flex-col justify-between gap-3 rounded-xl p-3.5 outline-none md:min-h-[132px] md:p-4"
    >
      <span className="flex items-center justify-between">
        <span className="tile-icon">{icon}</span>
        {count !== undefined && (
          <span className="font-heading text-[26px] leading-none font-extrabold tracking-[-0.04em] tabular-nums md:text-3xl">
            {count}
          </span>
        )}
      </span>
      <span className="font-heading text-[15px] leading-tight font-bold tracking-[-0.03em] md:text-base">{label}</span>
    </Link>
  );
}

/**
 * The dashboard's four buttons, just their names, with how many products are live. Their colours are
 * `home-tiles` in globals.css: Add product and View shop violet, Products white, Share silver.
 * View shop opens what customers see, in a new tab. GATE: IDEA-WP-22-17
 */
export function HomeButtons({
  shopPath,
  live,
  className,
}: {
  shopPath: string;
  /** how many products customers can see */
  live: number;
  className?: string;
}) {
  return (
    <nav aria-label="Your shop" className={cn("home-tiles grid grid-cols-2 gap-3.5 md:grid-cols-4 md:gap-4 lg:grid-cols-2", className)}>
      <Tile href="/products/new" icon={<Plus aria-hidden strokeWidth={2.4} />} label="Add product" />
      <Tile href="/products" icon={<Package aria-hidden strokeWidth={2.2} />} label="Products" count={live} />
      <Tile href="/share" icon={<Share2 aria-hidden strokeWidth={2.2} />} label="Share" />
      <Tile href={shopPath} icon={<StoreIcon />} label="View shop" newTab />
    </nav>
  );
}
