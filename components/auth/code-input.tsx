"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Six boxes for the code from the email. One real input sits on top of them,
 * invisible, so typing, pasting and the phone's "from Messages/Mail" autofill
 * all behave the way a plain text field does.
 */
export function CodeInput({
  value,
  onChange,
  length = 6,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <div aria-hidden className="flex gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              // Sticker: white boxes with the ink outline; the one being typed turns violet
              "grid h-[54px] w-full max-w-[46px] place-items-center rounded-lg bg-card font-heading text-xl font-bold tabular-nums shadow-[inset_0_0_0_1.5px_var(--ink)]",
              focused && i === active && "shadow-[inset_0_0_0_2px_var(--primary)]",
              disabled && "opacity-50",
            )}
          >
            {value[i] ?? (focused && i === active ? <span className="h-6 w-px animate-pulse bg-foreground" /> : null)}
          </span>
        ))}
      </div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        enterKeyHint="done"
        maxLength={length}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={`${length}-digit code`}
        className="absolute inset-0 size-full cursor-text rounded-xl text-base opacity-0"
      />
    </div>
  );
}
