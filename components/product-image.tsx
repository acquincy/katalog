import { initials, mediaPath } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Soft tints for products that have no photo yet.
const TINTS = [
  "from-[oklch(0.94_0.04_293)] to-[oklch(0.9_0.07_293)] text-[oklch(0.45_0.18_287)]",
  "from-[oklch(0.95_0.035_350)] to-[oklch(0.91_0.06_350)] text-[oklch(0.5_0.16_355)]",
  "from-[oklch(0.95_0.04_250)] to-[oklch(0.91_0.06_255)] text-[oklch(0.45_0.14_258)]",
  "from-[oklch(0.95_0.04_60)] to-[oklch(0.91_0.07_55)] text-[oklch(0.5_0.13_50)]",
  "from-[oklch(0.95_0.035_170)] to-[oklch(0.91_0.06_170)] text-[oklch(0.45_0.1_170)]",
  "from-[oklch(0.95_0.035_315)] to-[oklch(0.91_0.06_315)] text-[oklch(0.47_0.16_315)]",
];

function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** A product photo, or a soft gradient tile with initials when there is none yet. */
export function ProductImage({
  image,
  name,
  className,
  sizes,
  priority,
}: {
  image: string | null | undefined;
  name: string;
  className?: string;
  sizes?: "thumb" | "card" | "full";
  priority?: boolean;
}) {
  if (image) {
    return (
      // Plain <img>: these are the seller's own uploads, already shrunk in the browser.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={mediaPath(image)}
        alt={name}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn("bg-muted object-cover", className)}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cn(
        "grid place-items-center bg-linear-to-br font-extrabold tracking-tight select-none",
        sizes === "thumb" ? "text-base" : sizes === "full" ? "text-7xl" : "text-3xl",
        tintFor(name),
        className,
      )}
    >
      {initials(name)}
    </div>
  );
}
