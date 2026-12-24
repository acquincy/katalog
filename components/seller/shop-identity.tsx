"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, Loader2, Pencil, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { checkUsername, setUsername } from "@/app/actions";
import { Wordmark } from "@/components/catalogue";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { localPhone } from "@/lib/phone";
import type { Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The seller's profile, the first thing on their dashboard, made like an ID card lying on
 * its side: "Seller ID" alone on a violet band, the shop's picture in a circle on the left
 * (the camera at its bottom changes it) with its details beside it, and Katalog, who gives
 * the card out, at the foot with Edit profile. The body is the same silver as the Share
 * button. It stays short, so the buttons below it show on a phone's first screen: what the
 * shop sells takes two lines at most here. GATE: IDEA-WP-22-17
 */
export function ShopIdentity({
  shop,
  className,
}: {
  shop: Pick<Shop, "name" | "slug" | "tagline" | "location" | "phone" | "logo">;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);

  return (
    <section aria-label="Your profile" className={cn("id-card silver-face flex flex-col overflow-hidden rounded-xl", className)}>
      <p className="id-rule shrink-0 border-b bg-primary py-2.5 text-center font-heading text-lg leading-none font-extrabold tracking-[-0.02em] text-white md:py-3 md:text-2xl">
        Seller ID
      </p>

      <div className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] content-center items-center gap-x-3 px-3 py-2.5 md:gap-x-6 md:p-5">
        <Link
          href="/settings?edit=photo"
          aria-label={shop.logo ? "Change profile photo" : "Add profile photo"}
          className="group relative mb-1.5 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-[6px]"
        >
          <ShopAvatar shop={shop} className="id-photo text-[30px] ring-0 md:text-5xl" />
          <span className="id-rule absolute -bottom-2 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border bg-card text-ink md:size-10">
            <Camera aria-hidden className="size-[18px] transition-transform group-active:scale-90 md:size-5" strokeWidth={2.4} />
          </span>
        </Link>

        <div className="min-w-0">
          <h1 className="text-[19px] leading-[1.1] font-extrabold tracking-[-0.045em] [overflow-wrap:anywhere] md:text-[32px]">{shop.name}</h1>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`Change username @${shop.slug}`}
            className="relative mt-1 block max-w-full rounded-md text-[15px] font-bold text-primary underline decoration-primary/50 decoration-2 underline-offset-[3px] outline-none after:absolute after:-inset-x-2 after:-inset-y-2 hover:decoration-primary focus-visible:ring-2 focus-visible:ring-ring md:text-lg"
          >
            <span className="block truncate">@{shop.slug}</span>
          </button>
          {shop.tagline && <p className="mt-1 line-clamp-2 text-sm leading-snug font-semibold [overflow-wrap:anywhere] md:text-base">{shop.tagline}</p>}
          <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-2 md:mt-4 md:gap-x-8">
            <Detail label="WhatsApp">{localPhone(shop.phone)}</Detail>
            {shop.location && <Detail label="Location">{shop.location}</Detail>}
          </dl>
        </div>
      </div>

      <div className="id-rule mx-3 flex shrink-0 items-center justify-between gap-3 border-t pt-2 pb-2.5 md:mx-5 md:pt-3 md:pb-4">
        <Wordmark className="gap-2 text-[15px] font-extrabold md:text-lg [&>svg]:size-[1.97rem] md:[&>svg]:size-[2.36rem]" />
        <Button variant="outline" size="touch-sm" nativeButton={false} render={<Link href="/settings" />} className="font-bold">
          <Pencil strokeWidth={2.4} /> Edit profile
        </Button>
      </div>

      <UsernameDialog open={editing} onOpenChange={setEditing} shop={shop} />
    </section>
  );
}

/** One line of the card: what it is, small, over what it says. */
function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] leading-none font-bold text-ink/65 md:text-xs">{label}</dt>
      <dd className="mt-1 text-[13px] leading-snug font-bold [overflow-wrap:anywhere] md:text-base">{children}</dd>
    </div>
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
