"use client";

import { useState } from "react";
import { toast } from "@/components/notice";
import { cn } from "@/lib/utils";

/**
 * The number between − and +. Tap it to type a quantity. Anything above `max`
 * snaps back to `max` straight away, with a toast saying why; clearing it and
 * tapping away keeps the last good number.
 */
export function QtyNumber({
  value,
  max,
  onChange,
  maxMessage,
  className,
}: {
  value: number;
  max: number;
  onChange: (qty: number) => void;
  /** what the toast says when the customer asks for more than `max` */
  maxMessage: string;
  className?: string;
}) {
  // null while not being edited, so the field always shows the real quantity.
  const [draft, setDraft] = useState<string | null>(null);

  function type(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    if (digits === "") return setDraft("");
    const wanted = Number(digits);
    if (wanted > max) {
      setDraft(String(max));
      onChange(max);
      toast.info(maxMessage, { id: "qty-max" });
      return;
    }
    setDraft(digits);
    if (wanted >= 1) onChange(wanted);
  }

  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      enterKeyHint="done"
      aria-label="Quantity"
      value={draft ?? String(value)}
      disabled={max < 1}
      onFocus={(e) => {
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => type(e.target.value)}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className={cn(
        "rounded-md bg-transparent text-center font-bold tabular-nums outline-none focus:bg-secondary focus:ring-2 focus:ring-ring disabled:opacity-50",
        className,
      )}
    />
  );
}
