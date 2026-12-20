"use client";

import { Camera } from "lucide-react";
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
    <div className={cn("flex items-center gap-4", className)}>
      <label htmlFor={id} className="relative cursor-pointer rounded-full outline-none">
        <ShopAvatar
          shop={removed ? { name: shop.name } : shop}
          src={preview}
          className="size-24 text-3xl ring-4 ring-background"
        />
        <span className="absolute right-0 bottom-0 grid size-9 place-items-center rounded-full bg-tag text-tag-foreground shadow-md ring-2 ring-background">
          <Camera className="size-4.5" />
        </span>
      </label>
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="sr-only" />
      <div className="flex flex-col items-start gap-1">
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
            className="px-1 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-stamp hover:underline"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
