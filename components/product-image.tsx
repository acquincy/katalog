import { initials, mediaPath } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Soft tints for products that have no photo yet.
const TINTS = [
  "bg-[oklch(0.9_0.05_272)] text-[oklch(0.36_0.12_272)]",
  "bg-[oklch(0.92_0.07_88)] text-[oklch(0.42_0.1_70)]",
  "bg-[oklch(0.91_0.05_31)] text-[oklch(0.48_0.16_31)]",
  "bg-[oklch(0.91_0.05_158)] text-[oklch(0.38_0.09_158)]",
  "bg-[oklch(0.91_0.045_345)] text-[oklch(0.4_0.13_345)]",
  "bg-[oklch(0.91_0.04_205)] text-[oklch(0.4_0.08_205)]",
];

function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** A product photo, or a calm coloured tile with initials when there is none yet. */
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
        "hatch grid place-items-center font-heading font-bold italic select-none",
        sizes === "thumb" ? "text-base" : sizes === "full" ? "text-6xl" : "text-3xl",
        tintFor(name),
        className,
      )}
    >
      {initials(name)}
    </div>
  );
}
