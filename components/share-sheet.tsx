"use client";

import { Check, Copy, Download, Link2, Share2 } from "lucide-react";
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
import { FacebookGlyph, InstagramGlyph, TelegramGlyph, TikTokGlyph, WhatsAppGlyph, XGlyph } from "@/components/sticker";
import { TikTokSheet } from "@/components/tiktok-sheet";
import { Textarea } from "@/components/ui/textarea";
import { mediaPath, tiktokCaption, type ShareTarget } from "@/lib/catalog";
import { markLink, type Mark } from "@/lib/source";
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

/**
 * The six apps as thick 3D coins, the ones from the landing page (IDEA-WP-22-8):
 * WhatsApp violet, the rest lavender. A press pushes the coin in. Icons only;
 * the name is read out to screen readers.
 */
type AppButton = { label: string; icon: React.ReactNode; onClick: () => void; main?: boolean };

function AppRow({ apps, className }: { apps: AppButton[]; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-2", className)}>
      {apps.map((app) => (
        <button
          key={app.label}
          type="button"
          onClick={app.onClick}
          aria-label={`Share on ${app.label}`}
          title={app.label}
          className={cn(
            "coin group/coin grid aspect-square w-full max-w-[54px] place-items-center rounded-full outline-none",
            app.main ? "bg-primary text-white" : "bg-lavender text-ink",
          )}
        >
          <span className="coin-mark grid size-full place-items-center">{app.icon}</span>
        </button>
      ))}
    </div>
  );
}

const GLYPH = "size-[64%]";

/**
 * The share controls themselves. Used inside the drawer (one tap from any
 * product) and laid out flat on the Share page.
 */
export function SharePanel({ target, className }: { target: ShareTarget; className?: string }) {
  // The seller edits the words only; the link rides along at the end, unseen.
  const [words, setWords] = useState(() => target.caption.replace(target.url, "").trimEnd());
  const caption = `${words} ${target.url}`;
  const captionFor = (mark: Mark) => `${words} ${markLink(target.url, mark)}`;
  const canNativeShare = useCanNativeShare();
  const [busy, setBusy] = useState(false);
  const [tiktok, setTiktok] = useState(false);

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
    const copied = await copyText(captionFor("ig"));
    const file = await photoFile(target);
    if (file) downloadFile(file);
    toast.success(copied ? "Caption copied" : "Ready for Instagram", {
      description: file ? "Photo saved. Paste in Instagram" : "Paste in Instagram",
    });
  }

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <div>
        <label htmlFor="share-caption" className="mb-1.5 block text-sm font-semibold">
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

      <AppRow
        className="mx-auto w-full max-w-sm"
        apps={[
          { label: "WhatsApp", main: true, icon: <WhatsAppGlyph className={GLYPH} />, onClick: () => open(`https://wa.me/?text=${enc(captionFor("wa"))}`) },
          { label: "Instagram", icon: <InstagramGlyph className={GLYPH} />, onClick: instagram },
          { label: "TikTok", icon: <TikTokGlyph className={GLYPH} />, onClick: () => setTiktok(true) },
          {
            label: "Facebook",
            icon: <FacebookGlyph className={GLYPH} />,
            onClick: () => open(`https://www.facebook.com/sharer/sharer.php?u=${enc(markLink(target.url, "fb"))}`),
          },
          { label: "X", icon: <XGlyph className="size-[56%]" />, onClick: () => open(`https://x.com/intent/post?text=${enc(captionFor("x"))}`) },
          {
            label: "Telegram",
            icon: <TelegramGlyph className={GLYPH} />,
            onClick: () => open(`https://t.me/share/url?url=${enc(markLink(target.url, "tg"))}&text=${enc(target.title)}`),
          },
        ]}
      />

      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          size="touch-sm"
          onClick={async () => {
            if (await copyText(target.url)) {
              reportShared();
              toast.copied("Link copied");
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
              if (await copyText(caption)) toast.copied("Caption copied");
            }}
          >
            <Copy /> Copy caption
          </Button>
        )}
      </div>

      <TikTokSheet
        target={target}
        caption={tiktokCaption(caption, target.url)}
        open={tiktok}
        onOpenChange={setTiktok}
        onShared={reportShared}
      />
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
 * The Share page: one card that fills the screen. The QR code with the shop's
 * photo in its middle, the name and @username, and the six apps as a row of
 * round icon buttons. Copy link and Save QR are single icon buttons in the
 * card's top corners. GATE: IDEA-WP-22-5
 */
export function ShareCard({
  target,
  qr,
  qrName,
  name,
  handle,
  avatar,
  note,
}: {
  target: ShareTarget;
  /** the QR code as a PNG data URL */
  qr: string;
  qrName: string;
  name: string;
  handle: string;
  /** the shop's photo or initials, set over the middle of the code */
  avatar: React.ReactNode;
  /** a line under the @username, e.g. while the link only works on this computer */
  note?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [tiktok, setTiktok] = useState(false);
  const enc = encodeURIComponent;
  const caption = target.caption;
  const captionFor = (mark: Mark) => caption.replace(target.url, () => markLink(target.url, mark));

  const open = (href: string) => {
    reportShared();
    window.open(href, "_blank", "noopener,noreferrer");
  };

  async function copy() {
    if (!(await copyText(target.url))) return void toast.error("Couldn’t copy");
    reportShared();
    setCopied(true);
    toast.copied("Link copied");
    window.setTimeout(() => setCopied(false), 1800);
  }

  const chip =
    "ink-line absolute top-3 grid size-10 place-items-center rounded-full bg-card text-ink outline-none transition-transform hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring active:scale-95";

  return (
    <div className="sign mr-[3px] mb-[3px] pt-11 [animation-duration:7s]">
      {/* the strings the sign hangs from */}
      <svg aria-hidden viewBox="0 0 100 44" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[45px] w-full">
        <path d="M50 0 14 44M50 0 86 44" fill="none" stroke="#0b0b10" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
      </svg>
      <section className="sticker relative flex min-h-[min(calc(var(--sh,100svh)-14.25rem),40rem)] flex-col items-center rounded-xl bg-card px-4 pt-14 pb-5 text-center">
        <button type="button" onClick={copy} aria-label={copied ? "Link copied" : "Copy link"} title="Copy link" className={cn(chip, "left-3")}>
          {copied ? <Check className="size-[18px]" strokeWidth={2.4} /> : <Copy className="size-[18px]" strokeWidth={2.2} />}
        </button>
        <a href={qr} download={qrName} aria-label="Save QR code" title="Save QR code" className={cn(chip, "right-3")}>
          <Download className="size-[18px]" strokeWidth={2.2} />
        </a>

        <div className="relative w-full max-w-[236px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR code for ${name}`} className="aspect-square w-full [image-rendering:pixelated]" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-1.5">{avatar}</span>
        </div>

        <p className="mt-4 font-heading text-lg leading-tight font-bold tracking-[-0.03em] break-words">{name}</p>
        <p className="mt-1 max-w-full truncate text-sm font-semibold text-primary">{handle}</p>
        {note && <p className="mt-2 text-xs font-medium text-muted-foreground">{note}</p>}

        <AppRow
          className="mt-auto w-full max-w-sm pt-6"
          apps={[
            { label: "WhatsApp", main: true, icon: <WhatsAppGlyph className={GLYPH} />, onClick: () => open(`https://wa.me/?text=${enc(captionFor("wa"))}`) },
            {
              label: "Instagram",
              icon: <InstagramGlyph className={GLYPH} />,
              onClick: async () => {
                reportShared();
                const ok = await copyText(captionFor("ig"));
                toast.success(ok ? "Caption copied" : "Open Instagram", { description: "Paste in your bio" });
              },
            },
            { label: "TikTok", icon: <TikTokGlyph className={GLYPH} />, onClick: () => setTiktok(true) },
            {
              label: "Facebook",
              icon: <FacebookGlyph className={GLYPH} />,
              onClick: () => open(`https://www.facebook.com/sharer/sharer.php?u=${enc(markLink(target.url, "fb"))}`),
            },
            { label: "X", icon: <XGlyph className="size-[56%]" />, onClick: () => open(`https://x.com/intent/post?text=${enc(captionFor("x"))}`) },
            {
              label: "Telegram",
              icon: <TelegramGlyph className={GLYPH} />,
              onClick: () => open(`https://t.me/share/url?url=${enc(markLink(target.url, "tg"))}&text=${enc(target.title)}`),
            },
          ]}
        />
        <TikTokSheet
          target={target}
          caption={tiktokCaption(caption, target.url)}
          open={tiktok}
          onOpenChange={setTiktok}
          onShared={reportShared}
        />
      </section>
    </div>
  );
}
