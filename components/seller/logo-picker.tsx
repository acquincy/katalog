"use client";

import { useId } from "react";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { shrinkImage } from "@/lib/shrink-image";
import { cn } from "@/lib/utils";

/**
 * The shop's profile photo: a big circle to tap. `preview` is the picked photo
 * (an object URL from usePickedPhoto); `removed` means drop the saved one.
 */
export function LogoPicker({
  shop,
  preview,
  removed = false,
  onChange,
  className,
}: {
  shop: { name: string; logo?: string | null };
  preview: string | null;
  removed?: boolean;
  onChange: (file: File | null, removed: boolean) => void;
  className?: string;
}) {
  const id = useId();
  const hasPhoto = Boolean(preview || (shop.logo && !removed));

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (picked) onChange(await shrinkImage(picked, 640), false);
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <label htmlFor={id} className="relative cursor-pointer rounded-full outline-none">
        <ShopAvatar
          shop={removed ? { name: shop.name } : shop}
          src={preview}
          className="size-[52px] text-base"
        />
      </label>
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="touch-sm"
          onClick={() => document.getElementById(id)?.click()}
        >
          {hasPhoto ? "Change photo" : "Add photo"}
        </Button>
        {hasPhoto && (
          <button
            type="button"
            onClick={() => onChange(null, Boolean(shop.logo))}
            className="px-1 text-sm font-medium text-muted-foreground underline underline-offset-4"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
