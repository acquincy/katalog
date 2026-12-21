"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AtSign, Check, ChevronDown, Copy, ExternalLink, Loader2, Pencil, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { checkUsername, setUsername } from "@/app/actions";
import { LogoMark } from "@/components/catalogue";
import { copyText } from "@/components/copy-button";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import type { Shop } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * The seller's name card at the top of the home screen, in the black of the
 * Katalog mark: the photo, the name and the @username, never the raw link. A tap
 * plays a short flourish (a light sweeps across, the photo's ring turns, the name
 * lifts in, the K sways) and opens Copy link, View shop, Username and Edit.
 */
export function ShopIdentity({
  shop,
  shopUrl,
  shopPath,
}: {
  shop: Pick<Shop, "name" | "slug" | "tagline" | "logo">;
  shopUrl: string;
  shopPath: string;
}) {
  const [open, setOpen] = useState(false);
  const [taps, setTaps] = useState(0);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const words = shop.name.trim().split(/\s+/);

  async function copy() {
    if (!(await copyText(shopUrl))) return void toast.error("Couldn’t copy");
    setCopied(true);
    toast.success("Link copied", { description: `@${shop.slug}` });
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-[#0b0b10] text-white shadow-soft">
      {/* a purple glow in one corner and a fine rule along the top */}
      <span aria-hidden className="absolute -top-24 -left-16 -z-10 size-56 rounded-full bg-primary/45 blur-3xl" />
      <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#a78bfa] to-transparent" />

      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setTaps((t) => t + 1);
        }}
        aria-expanded={open}
        className="relative flex w-full items-center gap-4 overflow-hidden p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] sm:p-5"
      >
        {/* the three-moon K, large and faint */}
        <span
          aria-hidden
          key={`k-${taps}`}
          className={cn("pointer-events-none absolute -top-5 right-8 origin-top text-white opacity-[0.07]", taps > 0 && "animate-moon-sway")}
        >
          <LogoMark tile={false} className="size-32" />
        </span>
        {taps > 0 && (
          <span
            key={`sheen-${taps}`}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 animate-sheen bg-linear-to-r from-transparent via-white/12 to-transparent"
          />
        )}

        <span className="relative grid size-16 shrink-0 place-items-center sm:size-[4.5rem]">
          <span
            key={`ring-${taps}`}
            aria-hidden
            className={cn(
              "absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#a78bfa,#5b34d9,#ffffff,#a78bfa)]",
              taps > 0 && "animate-ring-turn",
            )}
          />
          <span className="absolute inset-[2.5px] rounded-full bg-[#0b0b10]" />
          <ShopAvatar shop={shop} className="relative size-[calc(100%-9px)] bg-primary text-lg text-white" />
        </span>

        <span className="relative min-w-0 flex-1">
          <span key={`name-${taps}`} className="flex flex-wrap gap-x-[0.26em] font-heading text-[1.4rem] leading-tight font-bold tracking-[-0.02em] sm:text-2xl">
            {words.map((word, i) => (
              <span key={i} className={cn("inline-block", taps > 0 && "animate-word-up")} style={{ animationDelay: `${i * 70}ms` }}>
                {word}
              </span>
            ))}
          </span>
          <span className="mt-1 block truncate text-sm font-bold whitespace-nowrap text-[#c4b5fd]">@{shop.slug}</span>
          {shop.tagline && <span className="block truncate text-xs text-white/55">{shop.tagline}</span>}
        </span>

        <ChevronDown
          aria-hidden
          className={cn("relative size-5 shrink-0 text-white/50 transition-transform duration-500", open && "rotate-180 text-white")}
        />
      </button>

      {/* the actions slide out from under the name */}
      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <div className="grid grid-cols-4 gap-2 border-t border-white/10 p-3 sm:p-4" inert={!open}>
            <Action onClick={copy} label={copied ? "Copied" : "Copy link"} delay={0} open={open}>
              {copied ? <Check /> : <Copy />}
            </Action>
            <Action href={shopPath} label="View shop" delay={50} open={open} external>
              <ExternalLink />
            </Action>
            <Action onClick={() => setEditing(true)} label="Username" delay={100} open={open}>
              <AtSign />
            </Action>
            <Action href="/settings" label="Edit" delay={150} open={open}>
              <Pencil />
            </Action>
          </div>
        </div>
      </div>

      <UsernameDrawer open={editing} onOpenChange={setEditing} shop={shop} />
    </section>
  );
}

function Action({
  children,
  label,
  delay,
  open,
  href,
  external,
  onClick,
}: {
  children: React.ReactNode;
  label: string;
  delay: number;
  open: boolean;
  href?: string;
  external?: boolean;
  onClick?: () => void;
}) {
  const className = cn(
    "flex h-16 flex-col items-center justify-center gap-1.5 rounded-lg bg-white/8 text-xs font-semibold text-white ring-1 ring-white/10 transition-all duration-500 hover:bg-white/14 active:scale-95 [&_svg]:size-[18px] [&_svg]:text-[#c4b5fd]",
    open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
  );
  const style = { transitionDelay: open ? `${delay}ms` : "0ms" };
  return href ? (
    <Link href={href} target={external ? "_blank" : undefined} className={className} style={style}>
      {children}
      {label}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className} style={style}>
      {children}
      {label}
    </button>
  );
}

/* ---------- username ---------- */

type CheckState = { state: "idle" | "checking" | "free" | "bad"; message?: string };

function UsernameDrawer({
  open,
  onOpenChange,
  shop,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shop: Pick<Shop, "name" | "slug" | "logo">;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent className="mx-auto max-w-lg">
        {/* mounted fresh on each open, so it starts from the current username */}
        {open && <UsernameEditor shop={shop} onDone={() => onOpenChange(false)} />}
      </DrawerContent>
    </Drawer>
  );
}

function UsernameEditor({ shop, onDone }: { shop: Pick<Shop, "name" | "slug" | "logo">; onDone: () => void }) {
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
      toast.success(`You’re now @${result.username}`, { description: "Old links still work" });
      router.refresh();
      onDone();
    });
  }

  const status = !changed ? { state: "idle" as const } : check;

  return (
    <form
      className="flex flex-col gap-5 p-4 pb-safe"
      onSubmit={(e) => {
        e.preventDefault();
        if (changed && status.state === "free") save();
      }}
    >
      <DrawerHeader className="p-0 text-center">
        <DrawerTitle className="text-xl font-extrabold">Your username</DrawerTitle>
      </DrawerHeader>

      {/* how it will look */}
      <div className="flex items-center gap-3 rounded-xl bg-[#0b0b10] p-3 text-white">
        <ShopAvatar shop={shop} className="size-11 bg-primary text-sm text-white" />
        <div className="min-w-0">
          <p className="truncate font-bold">{shop.name}</p>
          <p key={value} className="animate-word-up truncate text-sm font-bold text-[#c4b5fd]">@{value || "…"}</p>
        </div>
      </div>

      <div>
        <div
          className={cn(
            "flex h-14 items-center rounded-xl bg-secondary/70 px-4 ring-2 transition-colors focus-within:bg-card",
            status.state === "bad" ? "ring-destructive/60" : status.state === "free" ? "ring-success/60" : "ring-transparent focus-within:ring-primary/40",
          )}
        >
          <span className="text-lg font-bold text-primary">@</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 30))}
            autoFocus
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Username"
            className="h-full min-w-0 flex-1 bg-transparent pl-1 text-lg font-bold outline-none"
          />
          <span className="grid size-6 place-items-center" aria-hidden>
            {status.state === "checking" && <Loader2 className="size-5 animate-spin text-muted-foreground" />}
            {status.state === "free" && <Check className="size-5 text-success" strokeWidth={3} />}
            {status.state === "bad" && <X className="size-5 text-destructive" strokeWidth={3} />}
          </span>
        </div>
        <p
          aria-live="polite"
          className={cn(
            "mt-2 min-h-5 px-1 text-sm font-medium",
            status.state === "bad" ? "text-destructive" : status.state === "free" ? "text-success" : "text-muted-foreground",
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

      <Button type="submit" size="touch" disabled={!changed || status.state !== "free" || saving}>
        {saving ? "Saving…" : "Save username"}
      </Button>
    </form>
  );
}
