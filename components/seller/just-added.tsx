"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShareDrawer } from "@/components/share-sheet";
import type { ShareTarget } from "@/lib/catalog";

/**
 * The share sheet for a product saved a moment ago, open over the dashboard. Closing it
 * leaves the seller there. The page gives it the product's id as its key, so the next
 * new product opens it again. GATE: IDEA-WP-22-17
 */
export function JustAdded({ name, target }: { name: string; target: ShareTarget }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  return (
    <ShareDrawer
      target={target}
      open={open}
      heading={`${name} is live`}
      onOpenChange={(next) => {
        if (next) return;
        setOpen(false);
        // Drop ?added=… so a refresh does not reopen the sheet.
        router.replace("/", { scroll: false });
      }}
    />
  );
}
