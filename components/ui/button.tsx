import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full text-sm font-semibold whitespace-nowrap transition-all outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Sticker: filled buttons carry no outline; white ones carry the ink outline
        default: "bg-primary text-primary-foreground hover:bg-primary/92",
        // no green: the button that opens WhatsApp is violet like every main action
        whatsapp: "bg-primary text-primary-foreground hover:bg-primary/92",
        ink: "bg-ink text-ink-foreground hover:bg-ink/90",
        silver: "bg-metal text-silver-foreground hover:bg-secondary",
        outline:
          "bg-metal text-foreground hover:bg-secondary aria-expanded:bg-secondary",
        lavender: "ink-line bg-lavender text-ink hover:bg-secondary",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-white text-destructive shadow-[inset_0_0_0_1.5px_var(--destructive)] hover:bg-destructive/5 focus-visible:ring-destructive",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-2.5 text-[0.8rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7",
        "icon-lg": "size-9",
        touch:
          "h-11 gap-2 px-5 text-sm font-semibold [&_svg:not([class*='size-'])]:size-[18px]",
        "touch-sm":
          "h-10 gap-2 px-4 text-sm font-semibold [&_svg:not([class*='size-'])]:size-4",
        // a small pill beside a title or a field: 36px with a 44px tap area
        chip: "relative h-9 gap-1.5 px-3.5 text-[13px] after:absolute after:inset-x-0 after:-inset-y-1",
        "icon-touch": "size-11 [&_svg:not([class*='size-'])]:size-5",
      },
    },
    // The big buttons are keys: they stand proud of the page and press in (IDEA-WP-22-8)
    compoundVariants: [
      {
        variant: ["default", "whatsapp", "silver", "outline", "lavender"],
        size: ["touch", "touch-sm", "icon-touch"],
        className: "key active:not-aria-[haspopup]:scale-100",
      },
      {
        variant: "ink",
        size: ["touch", "touch-sm", "icon-touch"],
        className: "key active:not-aria-[haspopup]:scale-100 [--key-line:#4a4468]",
      },
      {
        variant: "destructive",
        size: ["touch", "touch-sm", "icon-touch"],
        className: "key active:not-aria-[haspopup]:scale-100 [--key-line:var(--destructive)]",
      },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
