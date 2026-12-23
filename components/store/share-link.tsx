"use client";

import { Share2 } from "lucide-react";
import { toast } from "@/components/notice";
import { copyText } from "@/components/copy-button";
import { cn } from "@/lib/utils";

export type Shared = {
  title: string;
  text?: string;
  /** the page's path; the origin is read in the browser */
  path: string;
};

/** The phone's own share sheet where there is one, otherwise the link is copied. */
export async function sharePage({ title, text, path }: Shared) {
  const url = `${window.location.origin}${path}`;
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
  }
  if (await copyText(url)) toast.copied("Link copied");
  else toast.error("Couldn’t copy");
}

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
}: Shared & {
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => sharePage({ title, text, path })}
      aria-label={iconOnly ? label : undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
        className,
      )}
    >
      <Share2 aria-hidden className="size-4" strokeWidth={2.2} />
      {!iconOnly && label}
    </button>
  );
}
