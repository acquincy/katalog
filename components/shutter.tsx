import { Awning } from "@/components/roof";
import { cn } from "@/lib/utils";

/**
 * A shop with its shutter down: what shows while a shop page loads (`busy`), and when
 * there is no shop at an address. It has the shape of the shop front that takes its
 * place. GATE: IDEA-WP-22-8, IDEA-WP-22-12
 */
export function ShutShop({ busy, className, children }: { busy?: boolean; className?: string; children?: React.ReactNode }) {
  return (
    <div className={cn("front front-wide", className)}>
      <Awning className="front-roof" />
      <div className={cn("front-shut slats", busy && "slats-busy")}>{children}</div>
    </div>
  );
}
