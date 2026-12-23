"use client";

import { Download, Ellipsis, Share2 } from "lucide-react";
import { useInstall } from "@/components/pwa/install-button";
import { sharePage, type Shared } from "@/components/store/share-link";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/**
 * The one button on a shop's sign: everything a customer can do with the shop besides
 * buying. Download adds the shop to their home screen, and goes once it is there.
 * GATE: IDEA-WP-22-14
 */
export function ShopMore({ name, share }: { name: string; share: Shared }) {
  const { mode, install, help } = useInstall(name);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="More" title="More" className="sign-key sign-mark">
          <Ellipsis aria-hidden className="size-[26px]" strokeWidth={2.4} />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-44">
          <DropdownMenuItem onClick={() => sharePage(share)}>
            <Share2 /> Share
          </DropdownMenuItem>
          {mode !== "installed" && (
            <DropdownMenuItem onClick={install}>
              <Download /> Download
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {help}
    </>
  );
}
