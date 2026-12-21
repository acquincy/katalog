import { initials, mediaPath } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Flat violet tints for products that have no photo yet (no other hues: IDEA-WP-22-5).
const TINTS = ["bg-[#e2dbff] text-[#5b34d9]", "bg-[#ddd4ff] text-[#4a2bb8]", "bg-[#cdbfff] text-[#3f22a8]", "bg-[#ebe6ff] text-[#5b34d9]"];

function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** A product photo, or a flat violet tile with initials when there is none yet. */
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
        "grid place-items-center font-heading font-bold tracking-[-0.03em] select-none",
        sizes === "thumb" ? "text-base" : sizes === "full" ? "text-7xl" : "text-3xl",
        tintFor(name),
        className,
      )}
    >
      {initials(name)}
    </div>
  );
}
