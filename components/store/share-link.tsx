"use client";

import { Share2 } from "lucide-react";
import { toast } from "@/components/notice";
import { copyText } from "@/components/copy-button";
import { cn } from "@/lib/utils";

/**
 * A customer passing a shop or product on to a friend: the phone's own share
 * sheet where there is one, otherwise the link is copied.
 */
export function ShareLink({
  title,
  text,
  path,
  label = "Share",
  className,
  iconOnly,
}: {
  title: string;
  text?: string;
  /** the page's path; the origin is read in the browser */
  path: string;
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  async function share() {
    const url = `${window.location.origin}${path}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    if (await copyText(url)) toast.success("Link copied");
    else toast.error("Couldn’t copy");
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={iconOnly ? label : undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold outline-none transition-transform focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95",
        className,
      )}
    >
      <Share2 className="size-[1.1em]" />
      {!iconOnly && label}
    </button>
  );
}
