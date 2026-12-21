"use client";

import { Check, Info, X } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/**
 * Every in-app notification, in one pattern: a small black card in the middle
 * of the screen with a round icon and a few words. One at a time; a new one
 * replaces the last. Tap to close. Call it like sonner's `toast`.
 * `toast.copied` is the quiet one: a little pill near the bottom, for "Link copied".
 */

type Kind = "success" | "error" | "info";
type Notice = { key: number; kind: Kind; title: string; description?: string; small?: boolean; leaving?: boolean };
type Options = { description?: string; id?: string; small?: boolean };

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
  current = { key: ++counter, kind, title, description: options?.description, small: options?.small };
  emit();
  window.clearTimeout(timer);
  timer = window.setTimeout(dismiss, kind === "error" ? 2600 : options?.small ? 1400 : 1700);
}

export const toast = Object.assign((title: string, options?: Options) => show("info", title, options), {
  success: (title: string, options?: Options) => show("success", title, options),
  error: (title: string, options?: Options) => show("error", title, options),
  info: (title: string, options?: Options) => show("info", title, options),
  /** a little pill toast: for copying, where a full card is too much */
  copied: (title: string) => show("success", title, { small: true }),
  dismiss,
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const ICON = {
  success: { icon: Check, ring: "bg-primary text-white" },
  error: { icon: X, ring: "bg-destructive text-white" },
  info: { icon: Info, ring: "bg-lavender text-[#0b0b10]" },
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
    <div
      className={cn(
        "pointer-events-none fixed inset-0 z-[100] grid justify-items-center p-6",
        notice?.small ? "items-end pb-[calc(6.5rem+env(safe-area-inset-bottom))]" : "items-center",
      )}
      aria-live="polite"
    >
      {notice && (notice.small ? <NoticePill key={notice.key} notice={notice} /> : <NoticeCard key={notice.key} notice={notice} />)}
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
        "pointer-events-auto flex max-w-64 min-w-40 flex-col items-center gap-2.5 rounded-xl bg-[#0b0b10] px-5 pt-4 pb-3.5 text-center text-white",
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

/** The little one: a dark pill with a purple tick and two words. */
function NoticePill({ notice }: { notice: Notice }) {
  return (
    <button
      type="button"
      onClick={dismiss}
      role="status"
      className={cn(
        "pointer-events-auto flex h-9 items-center gap-2 rounded-full bg-[#0b0b10] pr-4 pl-1.5 text-[13px] font-semibold text-white",
        notice.leaving
          ? "animate-out fade-out slide-out-to-bottom-2 duration-150 fill-mode-forwards"
          : "animate-in fade-in slide-in-from-bottom-2 duration-200",
      )}
    >
      <span className="grid size-6 place-items-center rounded-full bg-primary text-white">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      {notice.title}
    </button>
  );
}
