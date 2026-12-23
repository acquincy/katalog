"use client"

import * as React from "react"
import { Select as SelectPrimitive } from "@base-ui/react/select"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "cn"

/**
 * The one dropdown for picking from a list: the list opens in a sticker card
 * and the picked row carries a violet tick. Never use the browser's own <select>.
 */
const Select = SelectPrimitive.Root

/** The closed dropdown as a form field, the same shape as Input. */
function SelectField({
  className,
  placeholder,
  ...props
}: SelectPrimitive.Trigger.Props & { placeholder?: string }) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-field"
      className={cn(
        "group/select flex h-12 w-full items-center justify-between gap-3 rounded-lg border-[1.5px] border-input bg-card px-3.5 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-[0.5px] focus-visible:ring-ring data-popup-open:border-ring data-popup-open:ring-[0.5px] data-popup-open:ring-ring",
        className
      )}
      {...props}
    >
      <SelectPrimitive.Value
        placeholder={placeholder}
        className="min-w-0 truncate data-placeholder:text-muted-foreground"
      />
      <SelectPrimitive.Icon className="shrink-0 text-ink transition-transform group-data-popup-open/select:rotate-180">
        <ChevronDown className="size-5" strokeWidth={2.2} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

/** The closed dropdown as anything else, e.g. a round icon button. */
const SelectTrigger = SelectPrimitive.Trigger

function SelectContent({
  className,
  align = "start",
  children,
  ...props
}: SelectPrimitive.Popup.Props &
  Pick<SelectPrimitive.Positioner.Props, "align">) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner
        side="bottom"
        align={align}
        sideOffset={8}
        alignItemWithTrigger={false}
        className="isolate z-50 outline-none"
      >
        <SelectPrimitive.Popup
          data-slot="select-content"
          className={cn(
            "sticker max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-xl bg-popover p-1.5 text-popover-foreground outline-none transition-[transform,scale,opacity] duration-200 ease-[cubic-bezier(0.3,1.4,0.5,1)] data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:[transform:perspective(700px)_rotateX(-62deg)] data-starting-style:opacity-0 motion-reduce:transition-none",
            className
          )}
          {...props}
        >
          <SelectPrimitive.List>{children}</SelectPrimitive.List>
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({
  className,
  children,
  ...props
}: SelectPrimitive.Item.Props) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "flex h-11 cursor-pointer items-center justify-between gap-4 rounded-lg px-3 text-sm font-medium outline-none select-none data-highlighted:bg-secondary data-selected:font-bold",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="shrink-0 text-primary">
        <Check className="size-[18px]" strokeWidth={2.8} />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

export { Select, SelectContent, SelectField, SelectItem, SelectTrigger }
