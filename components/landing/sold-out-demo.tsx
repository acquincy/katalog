"use client";

import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** A product and its Sold out switch, working: flip it and the photo changes. */
export function SoldOutDemo({ photo }: { photo: string }) {
  const [soldOut, setSoldOut] = useState(false);
  return (
    <div className="flex items-center gap-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo}
        alt="Gold heels"
        loading="lazy"
        className={cn("h-36 w-28 rounded-xl object-cover transition-[filter,opacity] duration-300", soldOut && "opacity-55 grayscale")}
      />
      <label className="flex cursor-pointer flex-col items-start gap-3 text-base font-bold">
        Sold out
        <Switch checked={soldOut} onCheckedChange={setSoldOut} className="origin-left scale-150" />
      </label>
    </div>
  );
}
