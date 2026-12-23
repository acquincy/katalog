import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** The back button on every screen: a round white chip with the ink outline, inside a 44px tap area. */
export function BackLink({ href, className }: { href: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label="Back"
      className={cn(
        "group/chip -m-[5px] grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <span className="ink-line grid size-[34px] place-items-center rounded-full bg-card text-ink transition-transform group-hover/chip:bg-secondary group-active/chip:scale-90">
        <ChevronLeft className="size-5 -translate-x-px" strokeWidth={2.4} />
      </span>
    </Link>
  );
}
