"use client";

import { useRef, useState } from "react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

/**
 * A product's photos: swipe on a phone, with dots for where you are; on wider
 * screens thumbnails under the photo too. The box carries data-fly-source so
 * "add to cart" lifts the photo in view.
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

  if (images.length <= 1) {
    return (
      <div data-fly-source className="relative overflow-hidden bg-muted sm:rounded-3xl">
        <ProductImage image={images[0]} name={name} sizes="full" priority className="aspect-square w-full" />
        {badge && <div className="absolute top-3 left-3">{badge}</div>}
      </div>
    );
  }

  return (
    <div>
      <div data-fly-source className="relative overflow-hidden bg-muted sm:rounded-3xl">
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
              className="aspect-square w-full shrink-0 snap-center"
            />
          ))}
        </div>
        {badge && <div className="absolute top-3 left-3">{badge}</div>}
        <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5" aria-hidden>
          {images.map((image, i) => (
            <span
              key={image}
              className={cn(
                "h-1.5 rounded-full bg-white/70 shadow-sm transition-all duration-300",
                i === index ? "w-5 bg-white" : "w-1.5",
              )}
            />
          ))}
        </div>
        <span className="absolute top-3 right-3 rounded-lg bg-black/45 px-2.5 py-1 text-xs font-semibold text-white tabular-nums backdrop-blur">
          {index + 1}/{images.length}
        </span>
      </div>
      <div className="mt-3 hidden gap-2 px-0 sm:flex">
        {images.map((image, i) => (
          <button
            key={image}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show photo ${i + 1}`}
            aria-current={i === index}
            className={cn(
              "overflow-hidden rounded-xl ring-2 ring-transparent transition",
              i === index ? "ring-primary" : "opacity-70 hover:opacity-100",
            )}
          >
            <ProductImage image={image} name="" sizes="thumb" className="size-16" />
          </button>
        ))}
      </div>
    </div>
  );
}
