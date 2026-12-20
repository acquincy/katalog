"use client";

import { Input } from "@/components/ui/input";
import { formatMoneyTyping } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A naira amount box: number keypad on phones, commas appear as you type. */
export function MoneyInput({
  value,
  onValueChange,
  className,
  big,
  ...props
}: {
  value: string;
  onValueChange: (value: string) => void;
  big?: boolean;
} & Omit<React.ComponentProps<"input">, "value" | "onChange" | "type">) {
  return (
    <div className="relative">
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-heading font-bold text-muted-foreground",
          big ? "text-2xl" : "text-base",
        )}
      >
        ₦
      </span>
      <Input
        {...props}
        value={value}
        onChange={(e) => onValueChange(formatMoneyTyping(e.target.value))}
        inputMode="decimal"
        autoComplete="off"
        placeholder={props.placeholder ?? "0"}
        className={cn(
          "pl-9 font-heading font-bold tabular-nums",
          big ? "h-16 pl-11 text-3xl" : "text-lg",
          className,
        )}
      />
    </div>
  );
}
