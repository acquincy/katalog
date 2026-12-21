"use client"

import { Switch as SwitchPrimitive } from "@base-ui/react/switch"
import { cn } from "cn"

function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default"
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer group/switch relative inline-flex shrink-0 items-center rounded-full border border-transparent transition-all outline-none group-has-[:focus-visible]/field-label:border-transparent group-has-[:focus-visible]/field-label:ring-0 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-[size=default]:h-[26px] data-[size=default]:w-[46px] data-[size=sm]:h-[20px] data-[size=sm]:w-[36px] data-checked:bg-primary data-unchecked:bg-card data-unchecked:shadow-[inset_0_0_0_1.5px_var(--ink)] data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        // Sticker: off is white with an ink outline and an ink knob; on is violet with a white knob
        className="pointer-events-none block rounded-full transition-transform data-checked:bg-white data-unchecked:bg-ink group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-[24px] group-data-[size=default]/switch:data-unchecked:translate-x-[4px] group-data-[size=sm]/switch:data-checked:translate-x-[19px] group-data-[size=sm]/switch:data-unchecked:translate-x-[3px]"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
