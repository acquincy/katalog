"use client";

import { useRef, useState } from "react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

/**
 * A product's photos in one tall sticker card: swipe on a phone, with a small
 * ink counter in the corner; on wider screens thumbnails under the photo too.
 * The box carries data-fly-source so "add to cart" lifts the photo in view.
 * GATE: IDEA-WP-22-5
 */
export function Gallery({ images, name, badge }: { images: string[]; name: string; badge?: React.ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  function go(i: number) {
    const el = scroller.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  }

  const frame = "sticker relative mr-[3px] mb-[3px] overflow-hidden rounded-xl bg-grape";

  if (images.length <= 1) {
    return (
      <div data-fly-source className={frame}>
        <ProductImage image={images[0]} name={name} sizes="full" priority className="aspect-3/4 w-full" />
        {badge && <div className="absolute top-3 left-3">{badge}</div>}
      </div>
    );
  }

  return (
    <div>
      <div data-fly-source className={frame}>
        <div
          ref={scroller}
          onScroll={onScroll}
          className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        >
          {images.map((image, i) => (
            <ProductImage
              key={image}
              image={image}
              name={`${name}, photo ${i + 1} of ${images.length}`}
              priority={i === 0}
              className="aspect-3/4 w-full shrink-0 snap-center"
            />
          ))}
        </div>
        {badge && <div className="absolute top-3 left-3">{badge}</div>}
        <span className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-ink px-2.5 py-1 text-xs font-semibold text-white tabular-nums">
          {index + 1}/{images.length}
        </span>
      </div>
      <div className="mt-4 hidden gap-2.5 sm:flex">
        {images.map((image, i) => (
          <button
            key={image}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === index}
            className={cn(
              "overflow-hidden rounded-lg outline-none transition focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              i === index ? "shadow-[0_0_0_2px_var(--primary)]" : "shadow-[0_0_0_1.5px_var(--ink)] hover:opacity-80",
            )}
          >
            <ProductImage image={image} name="" sizes="thumb" className="aspect-3/4 w-14" />
          </button>
        ))}
      </div>
    </div>
  );
}
