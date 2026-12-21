"use client";

import { Check, Info, X } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/**
 * Every in-app notification, in one pattern: a small black card in the middle
 * of the screen with a round icon and a few words. One at a time; a new one
 * replaces the last. Tap to close. Call it like sonner's `toast`.
 */

type Kind = "success" | "error" | "info";
type Notice = { key: number; kind: Kind; title: string; description?: string; leaving?: boolean };
type Options = { description?: string; id?: string };

let current: Notice | null = null;
let counter = 0;
let timer: number | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function dismiss() {
  if (!current || current.leaving) return;
  current = { ...current, leaving: true };
  emit();
  const key = current.key;
  window.setTimeout(() => {
    if (current?.key === key) {
      current = null;
      emit();
    }
  }, 160);
}

function show(kind: Kind, title: string, options?: Options) {
  if (typeof window === "undefined") return;
  current = { key: ++counter, kind, title, description: options?.description };
  emit();
  window.clearTimeout(timer);
  timer = window.setTimeout(dismiss, kind === "error" ? 2600 : 1700);
}

export const toast = Object.assign((title: string, options?: Options) => show("info", title, options), {
  success: (title: string, options?: Options) => show("success", title, options),
  error: (title: string, options?: Options) => show("error", title, options),
  info: (title: string, options?: Options) => show("info", title, options),
  dismiss,
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const ICON = {
  success: { icon: Check, ring: "bg-primary text-white" },
  error: { icon: X, ring: "bg-destructive text-white" },
  info: { icon: Info, ring: "bg-silver text-[#0b0b10]" },
} as const;

/** Mount once, in the root layout. */
export function Notices() {
  const notice = useSyncExternalStore(subscribe, () => current, () => null);

  useEffect(() => {
    if (!notice) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notice]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[100] grid place-items-center p-6" aria-live="polite">
      {notice && (
        <NoticeCard key={notice.key} notice={notice} />
      )}
    </div>
  );
}

function NoticeCard({ notice }: { notice: Notice }) {
  const { icon: Icon, ring } = ICON[notice.kind];
  return (
    <button
      type="button"
      onClick={dismiss}
      role={notice.kind === "error" ? "alert" : "status"}
      className={cn(
        "pointer-events-auto flex max-w-64 min-w-40 flex-col items-center gap-2.5 rounded-2xl bg-[#0b0b10]/94 px-5 pt-4 pb-3.5 text-center text-white shadow-[0_10px_30px_-12px_rgb(11_11_16/0.45)] ring-1 ring-white/10 backdrop-blur-md",
        notice.leaving
          ? "animate-out fade-out zoom-out-95 duration-150 fill-mode-forwards"
          : "animate-in fade-in zoom-in-90 duration-200",
      )}
    >
      <span className={cn("grid size-9 place-items-center rounded-full", ring)}>
        <Icon className="size-[18px]" strokeWidth={3} />
      </span>
      <span className="text-sm leading-snug font-semibold">{notice.title}</span>
      {notice.description && <span className="-mt-1.5 text-xs leading-snug text-white/55">{notice.description}</span>}
    </button>
  );
}
