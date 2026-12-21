"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2, MapPin, Pencil, Phone, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { checkUsername, setUsername } from "@/app/actions";
import { copyText } from "@/components/copy-button";
import { ShopCard, ShopName, StoreIcon } from "@/components/sticker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { localPhone } from "@/lib/phone";
import type { Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The seller's own shop card at the top of the home screen. It is the same card
 * customers see: the striped roof, the checker, the name with its K badge, the
 * description, then the location and phone by their icons. On top of that the
 * seller gets the @username as a sticker (tap it to change it) and three pills:
 * View shop, Edit and copy link. GATE: IDEA-WP-22-5
 */
export function ShopIdentity({
  shop,
  shopUrl,
  shopPath,
}: {
  shop: Pick<Shop, "name" | "slug" | "tagline" | "location" | "phone" | "logo">;
  shopUrl: string;
  shopPath: string;
}) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);

  async function copy() {
    if (!(await copyText(shopUrl))) return void toast.error("Couldn’t copy");
    setCopied(true);
    toast.copied("Link copied");
    window.setTimeout(() => setCopied(false), 1600);
  }

  const onViolet =
    "inline-flex h-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.7)] outline-none transition-transform hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white active:scale-95";

  return (
    <ShopCard className="mr-[3px] mb-[3px]">
      <div className="flex flex-col items-start gap-2 px-4 pt-3 pb-4">
        <h1 className="max-w-full font-heading text-[1.625rem] leading-[1.12] font-extrabold tracking-[-0.03em] break-words">
          <ShopName name={shop.name} />
        </h1>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Change username @${shop.slug}`}
          className="ink-line inline-flex h-[26px] max-w-full -rotate-2 items-center rounded-full bg-lavender px-[11px] text-[13px] font-semibold text-ink outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white active:scale-95"
        >
          <span className="truncate">@{shop.slug}</span>
        </button>
        {shop.tagline && <p className="text-sm leading-snug">{shop.tagline}</p>}
        <div className="flex max-w-full flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] font-semibold">
          {shop.location && (
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <MapPin aria-hidden className="size-[15px] shrink-0" strokeWidth={2.2} />
              <span className="truncate">{shop.location}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Phone aria-hidden className="size-[15px] shrink-0" strokeWidth={2.2} />
            {localPhone(shop.phone)}
          </span>
        </div>

        <div className="mt-2 flex max-w-full flex-wrap items-center gap-2">
          <Link
            href={shopPath}
            target="_blank"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white pr-[18px] pl-[13px] text-sm font-semibold text-ink outline-none transition-transform focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary active:scale-95"
          >
            <StoreIcon className="text-primary" />
            View shop
          </Link>
          <Link href="/settings" className={cn(onViolet, "gap-2 pr-[18px] pl-[13px]")}>
            <Pencil aria-hidden className="size-4" strokeWidth={2.2} />
            Edit
          </Link>
          <button
            type="button"
            onClick={copy}
            aria-label={copied ? "Link copied" : "Copy link"}
            title="Copy link"
            className={cn(onViolet, "size-10")}
          >
            {copied ? <Check className="size-4" strokeWidth={2.4} /> : <Copy className="size-4" strokeWidth={2.2} />}
          </button>
        </div>
      </div>

      <UsernameDialog open={editing} onOpenChange={setEditing} shop={shop} />
    </ShopCard>
  );
}

/* ---------- username ---------- */

type CheckState = { state: "idle" | "checking" | "free" | "bad"; message?: string };

function UsernameDialog({
  open,
  onOpenChange,
  shop,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shop: Pick<Shop, "slug">;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[21.25rem] p-4">
        {/* mounted fresh on each open, so it starts from the current username */}
        {open && <UsernameEditor shop={shop} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function UsernameEditor({ shop, onDone }: { shop: Pick<Shop, "slug">; onDone: () => void }) {
  const router = useRouter();
  const [value, setValue] = useState(shop.slug);
  const [check, setCheck] = useState<CheckState>({ state: "idle" });
  const [saving, startSaving] = useTransition();
  const changed = value !== shop.slug;

  // ask the server a moment after the seller stops typing
  useEffect(() => {
    if (!changed) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      setCheck({ state: "checking" });
      const result = await checkUsername(value);
      if (!live) return;
      setCheck(result.available ? { state: "free" } : { state: "bad", message: result.problem ?? "Not available" });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [value, changed]);

  function save() {
    startSaving(async () => {
      const result = await setUsername(value);
      if (!result.ok) return void setCheck({ state: "bad", message: result.error });
      router.refresh();
      onDone();
    });
  }

  const status = !changed ? { state: "idle" as const } : check;

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && status.state === "free") save();
      }}
    >
      <DialogTitle className="pr-9 text-base font-bold tracking-[-0.02em]">Your username</DialogTitle>

      <div>
        {/* a field like every other: white, ink outline, violet while typing or once it is free */}
        <div
          className={cn(
            "flex h-12 items-center rounded-lg bg-card px-3.5 shadow-[inset_0_0_0_1.5px_var(--ink)] focus-within:shadow-[inset_0_0_0_2px_var(--primary)]",
            status.state === "free" && "shadow-[inset_0_0_0_2px_var(--primary)]",
            status.state === "bad" && "shadow-[inset_0_0_0_2px_var(--destructive)] focus-within:shadow-[inset_0_0_0_2px_var(--destructive)]",
          )}
        >
          <span className="text-base font-bold text-primary">@</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 30))}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Username"
            className="h-full min-w-0 flex-1 bg-transparent pl-1.5 text-base font-semibold outline-none"
          />
          <span className="grid size-6 place-items-center" aria-hidden>
            {status.state === "checking" && <Loader2 className="size-[18px] animate-spin text-muted-foreground" />}
            {status.state === "free" && <Check className="size-[18px] text-primary" strokeWidth={3} />}
            {status.state === "bad" && <X className="size-[18px] text-destructive" strokeWidth={3} />}
          </span>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "mt-2 min-h-5 text-[13px] font-medium",
            status.state === "bad" ? "text-destructive" : status.state === "free" ? "text-primary" : "text-muted-foreground",
          )}
        >
          {status.state === "free"
            ? `@${value} is free. Your links change to it.`
            : status.state === "bad"
              ? status.message
              : status.state === "checking"
                ? "Checking…"
                : "Letters, numbers and dashes."}
        </p>
      </div>

      <Button type="submit" size="touch" className="w-full" disabled={!changed || status.state !== "free" || saving}>
        {saving ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
