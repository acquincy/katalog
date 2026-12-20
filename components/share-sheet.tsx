"use client";

import { Check, Copy, Download, Link2, MessageCircle, Send, Share2 } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "@/components/notice";
import { markShared } from "@/app/actions";
import { copyText } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
import { Textarea } from "@/components/ui/textarea";
import { mediaPath, type ShareTarget } from "@/lib/catalog";
import { cn } from "@/lib/utils";

// Tell the server once per visit that the seller has started sharing.
let reported = false;
function reportShared() {
  if (reported) return;
  reported = true;
  void markShared().catch(() => {
    reported = false;
  });
}

const noop = () => () => {};
function useCanNativeShare(): boolean {
  return useSyncExternalStore(
    noop,
    () => typeof navigator.share === "function",
    () => false,
  );
}

async function photoFile(target: ShareTarget): Promise<File | null> {
  if (!target.image) return null;
  try {
    const res = await fetch(mediaPath(target.image));
    if (!res.ok) return null;
    const blob = await res.blob();
    const ext = target.image.split(".").pop() ?? "jpg";
    const base = target.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "product";
    return new File([blob], `${base}.${ext}`, { type: blob.type });
  } catch {
    return null;
  }
}

function downloadFile(file: File) {
  const href = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = href;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 2000);
}

function InstagramGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5.5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function XGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      <path d="M5 4.5 19 19.5M19 4.5 5 19.5" />
    </svg>
  );
}

function FacebookGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M13.6 21v-7.4h2.6l.4-3.1h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.3H8v3.1h2.6V21h3Z" />
    </svg>
  );
}

function Tile({
  label,
  className,
  children,
  ...props
}: { label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="flex flex-col items-center gap-1.5 rounded-xl py-1 text-xs font-medium text-foreground/80 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
      {...props}
    >
      <span className={cn("grid size-14 place-items-center rounded-2xl text-white [&_svg]:size-6", className)}>
        {children}
      </span>
      {label}
    </button>
  );
}

/**
 * The share controls themselves. Used inside the drawer (one tap from any
 * product) and laid out flat on the Share page.
 */
export function SharePanel({ target, className }: { target: ShareTarget; className?: string }) {
  // The seller edits the words only; the link rides along at the end, unseen.
  const [words, setWords] = useState(() => target.caption.replace(target.url, "").trimEnd());
  const caption = `${words} ${target.url}`;
  const canNativeShare = useCanNativeShare();
  const [busy, setBusy] = useState(false);

  const open = (href: string) => {
    reportShared();
    window.open(href, "_blank", "noopener,noreferrer");
  };
  const enc = encodeURIComponent;

  async function shareAnywhere() {
    setBusy(true);
    try {
      const file = await photoFile(target);
      const withPhoto = file && navigator.canShare?.({ files: [file] });
      // The caption already carries the link, so apps that drop `url` still get it.
      await navigator.share(withPhoto ? { files: [file], text: caption } : { title: target.title, text: caption });
      reportShared();
    } catch (err) {
      if ((err as DOMException).name !== "AbortError") {
        toast.error("Use the buttons below");
      }
    } finally {
      setBusy(false);
    }
  }

  async function instagram() {
    reportShared();
    const copied = await copyText(caption);
    const file = await photoFile(target);
    if (file) downloadFile(file);
    toast.success(copied ? "Caption copied" : "Ready for Instagram", {
      description: file ? "Photo saved. Paste in Instagram" : "Paste in Instagram",
    });
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div>
        <label htmlFor="share-caption" className="mb-1.5 block text-xs font-medium text-muted-foreground">
          Caption
        </label>
        <Textarea
          id="share-caption"
          value={words}
          onChange={(e) => setWords(e.target.value)}
          rows={4}
          className="min-h-28 text-sm"
        />
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <Link2 className="size-3.5 text-primary" /> Link to <span className="font-bold text-foreground">{target.handle}</span> added
        </p>
      </div>

      {canNativeShare && (
        <Button size="touch" onClick={shareAnywhere} disabled={busy}>
          <Share2 />
          {target.image ? "Share photo and caption" : "Share to any app"}
        </Button>
      )}

      <div className="grid grid-cols-5 gap-1">
        <Tile label="WhatsApp" className="bg-whatsapp" onClick={() => open(`https://wa.me/?text=${enc(caption)}`)}>
          <MessageCircle />
        </Tile>
        <Tile
          label="Instagram"
          className="bg-linear-to-tr from-amber-400 via-pink-500 to-purple-600"
          onClick={instagram}
        >
          <InstagramGlyph />
        </Tile>
        <Tile
          label="Facebook"
          className="bg-[#1877f2]"
          onClick={() => open(`https://www.facebook.com/sharer/sharer.php?u=${enc(target.url)}`)}
        >
          <FacebookGlyph />
        </Tile>
        <Tile label="X" className="bg-black" onClick={() => open(`https://x.com/intent/post?text=${enc(caption)}`)}>
          <XGlyph />
        </Tile>
        <Tile
          label="Telegram"
          className="bg-[#2aabee]"
          onClick={() => open(`https://t.me/share/url?url=${enc(target.url)}&text=${enc(target.title)}`)}
        >
          <Send />
        </Tile>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          size="touch-sm"
          onClick={async () => {
            if (await copyText(target.url)) {
              reportShared();
              toast.success("Link copied");
            }
          }}
        >
          <Link2 /> Copy link
        </Button>
        {target.image ? (
          <Button
            variant="outline"
            size="touch-sm"
            onClick={async () => {
              const file = await photoFile(target);
              if (file) downloadFile(file);
              else toast.error("Couldn’t save photo");
            }}
          >
            <Download /> Save photo
          </Button>
        ) : (
          <Button
            variant="outline"
            size="touch-sm"
            onClick={async () => {
              if (await copyText(caption)) toast.success("Caption copied");
            }}
          >
            <Copy /> Copy caption
          </Button>
        )}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Status: tap WhatsApp, then <strong>My status</strong>.
      </p>
    </div>
  );
}

export function ShareDrawer({
  target,
  open,
  onOpenChange,
  heading,
}: {
  target: ShareTarget | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  heading?: string;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle>
      <DrawerContent className="mx-auto max-w-lg">
        {target && (
          <div className="overflow-y-auto pb-safe">
            <DrawerHeader>
              <DrawerTitle>{heading ?? `Share ${target.title}`}</DrawerTitle>
              <DrawerDescription className="truncate font-semibold">{target.handle}</DrawerDescription>
            </DrawerHeader>
            {/* key: a fresh caption box for each thing being shared */}
            <SharePanel key={target.url} target={target} className="p-4" />
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** A button that opens the share drawer for one product or the shop. */
export function ShareButton({
  target,
  children,
  ...props
}: { target: ShareTarget } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" {...props} onClick={() => setOpen(true)}>
        {children ?? (
          <>
            <Share2 /> Share
          </>
        )}
      </Button>
      <ShareDrawer target={target} open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * The Share tab's buttons under the QR code: WhatsApp first and biggest, then
 * the other apps, then copy, save QR and the phone's own share menu.
 */
export function ShareButtons({ target, qr, qrName }: { target: ShareTarget; qr: string; qrName: string }) {
  const canNativeShare = useCanNativeShare();
  const [copied, setCopied] = useState(false);
  const enc = encodeURIComponent;
  const caption = target.caption;

  const open = (href: string) => {
    reportShared();
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const apps = [
    {
      label: "Instagram",
      className: "bg-linear-to-tr from-amber-400 via-pink-500 to-purple-600",
      icon: <InstagramGlyph />,
      onClick: async () => {
        reportShared();
        const ok = await copyText(caption);
        toast.success(ok ? "Caption copied" : "Open Instagram", { description: "Paste in your bio" });
      },
    },
    {
      label: "Facebook",
      className: "bg-[#1877f2]",
      icon: <FacebookGlyph />,
      onClick: () => open(`https://www.facebook.com/sharer/sharer.php?u=${enc(target.url)}`),
    },
    { label: "X", className: "bg-black", icon: <XGlyph />, onClick: () => open(`https://x.com/intent/post?text=${enc(caption)}`) },
    {
      label: "Telegram",
      className: "bg-[#2aabee]",
      icon: <Send />,
      onClick: () => open(`https://t.me/share/url?url=${enc(target.url)}&text=${enc(target.title)}`),
    },
  ];

  return (
    <div className="flex w-full flex-col gap-5">
      <button
        type="button"
        onClick={() => open(`https://wa.me/?text=${enc(caption)}`)}
        className="flex h-15 items-center justify-center gap-3 rounded-2xl bg-[#25d366] text-lg font-extrabold text-white shadow-[0_8px_21px_-10px_rgb(0_150_70/.32)] transition-transform active:scale-[0.98]"
      >
        <WhatsAppIcon className="size-7" />
        Share on WhatsApp
      </button>

      <div className="grid grid-cols-4 gap-2">
        {apps.map((app) => (
          <button
            key={app.label}
            type="button"
            onClick={app.onClick}
            className="flex flex-col items-center gap-2 text-xs font-semibold text-foreground/80 transition-transform active:scale-95"
          >
            <span className={cn("grid size-15 place-items-center rounded-xl text-white shadow-sm [&_svg]:size-7", app.className)}>
              {app.icon}
            </span>
            {app.label}
          </button>
        ))}
      </div>

      <div className={cn("grid gap-2", canNativeShare ? "grid-cols-3" : "grid-cols-2")}>
        <button
          type="button"
          onClick={async () => {
            if (!(await copyText(target.url))) return void toast.error("Couldn’t copy");
            reportShared();
            setCopied(true);
            toast.success("Link copied");
            window.setTimeout(() => setCopied(false), 1800);
          }}
          className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-secondary text-xs font-bold text-primary transition-transform active:scale-95"
        >
          {copied ? <Check className="size-5" /> : <Link2 className="size-5" />}
          {copied ? "Copied" : "Copy link"}
        </button>
        <a
          href={qr}
          download={qrName}
          className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-secondary text-xs font-bold text-primary transition-transform active:scale-95"
        >
          <Download className="size-5" />
          Save QR
        </a>
        {canNativeShare && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.share({ title: target.title, text: caption });
                reportShared();
              } catch {
                /* closed */
              }
            }}
            className="flex h-14 flex-col items-center justify-center gap-0.5 rounded-2xl bg-secondary text-xs font-bold text-primary transition-transform active:scale-95"
          >
            <Share2 className="size-5" />
            More
          </button>
        )}
      </div>
    </div>
  );
}
