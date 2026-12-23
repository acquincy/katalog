"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * A box for each character of the code from the email. One real input sits on top of them,
 * invisible, so typing, pasting and the phone's "from Messages/Mail" autofill
 * all behave the way a plain text field does.
 */
export function CodeInput({
  value,
  onChange,
  length = 6,
  letters = false,
  disabled,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  /** the code has capital letters as well as digits */
  letters?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <div aria-hidden className={cn("flex", length > 6 ? "gap-1.5" : "gap-2")}>
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              // Sticker: white boxes with the ink outline; the one being typed turns violet
              "grid h-[54px] w-full max-w-[46px] place-items-center rounded-lg bg-card font-heading text-xl font-bold tabular-nums shadow-[inset_0_0_0_1.5px_var(--ink)]",
              focused && i === active && "shadow-[inset_0_0_0_2px_var(--primary)]",
              value[i] && "bg-lavender",
              disabled && "opacity-50",
            )}
          >
            {value[i] ? <span className="animate-pop-in">{value[i]}</span> : (focused && i === active ? <span className="h-6 w-px animate-pulse bg-foreground" /> : null)}
          </span>
        ))}
      </div>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase().replace(letters ? /[^A-Z0-9]/g : /\D/g, "").slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode={letters ? "text" : "numeric"}
        pattern={letters ? undefined : "[0-9]*"}
        autoCapitalize={letters ? "characters" : undefined}
        spellCheck={false}
        autoComplete="one-time-code"
        enterKeyHint="done"
        maxLength={length}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label={letters ? `${length}-character code` : `${length}-digit code`}
        className="absolute inset-0 size-full cursor-text rounded-xl text-base opacity-0"
      />
    </div>
  );
}
