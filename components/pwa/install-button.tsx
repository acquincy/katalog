"use client";

import { Download, PlusSquare, Share } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { LogoMark } from "@/components/catalogue";
import { cn } from "@/lib/utils";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome fires this once, early; keep it for whichever button mounts later.
let saved: InstallPrompt | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallPrompt;
    for (const l of listeners) l();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    for (const l of listeners) l();
  });
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

type Mode = "prompt" | "ios" | "none";

function readMode(): Mode {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "none";
  if (saved) return "prompt";
  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "none";
}

/**
 * "Add to home screen": on Android it opens the browser's own install prompt,
 * on iPhone it shows the two taps Safari needs. Hidden once installed, and
 * wherever the browser cannot install.
 */
export function InstallButton({
  name,
  className,
  label = "Add to home screen",
  iconOnly,
  children,
}: {
  /** what the icon will be called, e.g. the shop's name */
  name: string;
  className?: string;
  label?: string;
  /** show the icon alone; the label is still read out */
  iconOnly?: boolean;
  /** shown around the button, only when installing is possible: (button) => frame */
  children?: (button: React.ReactNode) => React.ReactNode;
}) {
  const mode = useSyncExternalStore(subscribe, readMode, () => "none" as Mode);
  const [help, setHelp] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (mode === "none" || hidden) return null;

  async function install() {
    if (mode === "ios") {
      setHelp(true);
      return;
    }
    if (!saved) return;
    await saved.prompt();
    const { outcome } = await saved.userChoice;
    if (outcome === "accepted") setHidden(true);
    saved = null;
    for (const l of listeners) l();
  }

  const button = (
      <button
        type="button"
        onClick={install}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
          className,
        )}
      >
        <Download aria-hidden className="size-4" strokeWidth={2.2} />
        {!iconOnly && label}
      </button>
  );

  return (
    <>
      {children ? children(button) : button}

      <Drawer open={help} onOpenChange={setHelp} showSwipeHandle>
        <DrawerContent className="mx-auto max-w-lg">
          <div className="flex flex-col gap-4 p-5 pb-safe">
            <DrawerHeader className="p-0 text-left">
              <DrawerTitle>Add {name} to your home screen</DrawerTitle>
              <DrawerDescription>It opens like an app, straight to the shop.</DrawerDescription>
            </DrawerHeader>
            <ol className="flex flex-col gap-3">
              <li className="flex items-center gap-3 rounded-lg bg-secondary p-3.5">
                <span className="ink-line grid size-10 shrink-0 place-items-center rounded-full bg-card text-ink">
                  <Share className="size-5" />
                </span>
                <span className="text-sm">
                  Tap <b>Share</b> at the bottom of Safari
                </span>
              </li>
              <li className="flex items-center gap-3 rounded-lg bg-secondary p-3.5">
                <span className="ink-line grid size-10 shrink-0 place-items-center rounded-full bg-card text-ink">
                  <PlusSquare className="size-5" />
                </span>
                <span className="text-sm">
                  Choose <b>Add to Home Screen</b>, then <b>Add</b>
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setHelp(false)}
              className="h-11 rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              Got it
            </button>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}

/** The seller's "Katalog on your phone" card: only where the phone can install it. */
export function InstallKatalogCard() {
  return (
    <InstallButton name="Katalog" label="Add to home screen" className="ink-line mt-2.5 h-10 bg-card px-4 text-ink">
      {(button) => (
        <section className="sticker mr-[3px] mb-[3px] flex items-center gap-4 rounded-xl bg-card p-4">
          <LogoMark className="size-12" />
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-[15px] font-bold tracking-[-0.02em]">Katalog on your phone</h2>
            <p className="text-sm text-muted-foreground">Open your shop in one tap, like an app.</p>
            {button}
          </div>
        </section>
      )}
    </InstallButton>
  );
}
