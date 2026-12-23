import Link from "next/link";
import { CircleAlert } from "lucide-react";
import type { TakenDown } from "@/lib/server/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

/** What Katalog took off the site, and why, first thing on the seller's dashboard. GATE: IDEA-WP-22-18 */
export function TakenDownNotice({ takenDown, products, className }: { takenDown: TakenDown; products: Product[]; className?: string }) {
  const down = products.filter((p) => takenDown.products[p.id]);
  if (!takenDown.shop && down.length === 0) return null;
  return (
    <section
      aria-labelledby="taken-down-title"
      className={cn("rounded-xl bg-card p-4 shadow-[0_0_0_1.5px_var(--destructive)] md:p-5", className)}
    >
      <h2 id="taken-down-title" className="flex items-center gap-2 text-[17px] leading-tight font-extrabold tracking-[-0.03em]">
        <CircleAlert aria-hidden className="size-5 shrink-0 text-destructive" strokeWidth={2.4} />
        {takenDown.shop ? "Your shop is off the site" : "Taken off the site"}
      </h2>
      {takenDown.shop && <p className="mt-1.5 text-[15px]">{takenDown.shop}</p>}
      {down.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5 text-[15px]">
          {down.map((p) => (
            <li key={p.id}>
              <Link href={`/products/${p.id}`} className="font-bold underline underline-offset-4">
                {p.name}
              </Link>
              : {takenDown.products[p.id]}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-muted-foreground">Fix it, and Katalog will look again.</p>
    </section>
  );
}
