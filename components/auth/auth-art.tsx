import { Check } from "lucide-react";
import { LogoMark } from "@/components/catalogue";
import { WhatsAppIcon } from "@/components/store/whatsapp-icon";
import { cn } from "@/lib/utils";

/*
 * The picture on the sign-in screens: a seller's products drifting above the
 * one link that holds them, and a customer's list arriving on WhatsApp. It is
 * decoration only, so it is hidden from screen readers.
 */

function Sparkle({ className, delay = "0s" }: { className?: string; delay?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("absolute animate-twinkle", className)}
      style={{ animationDelay: delay }}
    >
      <path d="M12 0C13 8 16 11 24 12 16 13 13 16 12 24 11 16 8 13 0 12 8 11 11 8 12 0Z" fill="currentColor" />
    </svg>
  );
}

function ProductCard({
  emoji,
  name,
  price,
  was,
  badge,
  tint,
  tilt,
  delay,
  className,
}: {
  emoji: string;
  name: string;
  price: string;
  was?: string;
  badge?: string;
  tint: string;
  tilt: string;
  delay: string;
  className?: string;
}) {
  return (
    <div
      className={cn("animate-drift rounded-xl bg-white p-1.5 text-[#1d1838] shadow-[0_11px_28px_-11px_rgb(20_8_60/.25)]", className)}
      style={{ "--tilt": tilt, animationDelay: delay } as React.CSSProperties}
    >
      <div className={cn("relative grid aspect-square place-items-center rounded-lg bg-linear-to-br", tint)}>
        <span className="text-[2.6em] leading-none drop-shadow-sm">{emoji}</span>
        {badge && (
          <span className="absolute top-1.5 left-1.5 rounded-lg bg-[#e0306d] px-1.5 py-0.5 text-[0.55em] font-bold text-white">
            {badge}
          </span>
        )}
        <span className="absolute right-1.5 bottom-1.5 grid size-[1.6em] place-items-center rounded-lg bg-white text-[0.75em] font-bold text-[#5b34d9] shadow">
          +
        </span>
      </div>
      <p className="mt-1.5 truncate px-0.5 text-[0.62em] font-semibold">{name}</p>
      <p className="px-0.5 pb-0.5 text-[0.72em] font-extrabold">
        {price} {was && <s className="text-[0.8em] font-medium text-[#8a84a3]">{was}</s>}
      </p>
    </div>
  );
}

export function AuthArt({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative mx-auto h-52 w-full max-w-[22rem] text-[15px] select-none", className)}>
      {/* the threads that tie every product to the one link */}
      <svg viewBox="0 0 352 208" className="absolute inset-0 size-full" fill="none">
        <path d="M62 140C70 184 120 190 150 190" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 6" />
        <path d="M292 136C286 182 236 190 204 190" stroke="white" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="3 6" />
      </svg>

      <div className="absolute top-[16%] left-[3%] w-[6.1rem] opacity-95">
        <ProductCard emoji="👜" name="Beaded Clutch" price="₦12,000" tint="from-[#e6f0ff] to-[#c6d8ff]" tilt="-10deg" delay="-2.5s" />
      </div>
      <div className="absolute top-[12%] right-[3%] w-[6.1rem] opacity-95">
        <ProductCard emoji="👠" name="Block Heels" price="₦28,500" tint="from-[#fff1e2] to-[#ffd6ad]" tilt="9deg" delay="-4.5s" />
      </div>
      <div className="absolute top-0 left-1/2 z-10 w-[7.4rem] -translate-x-1/2">
        <ProductCard
          emoji="👗"
          name="Ankara Wrap Dress"
          price="₦35,000"
          was="₦40,000"
          badge="-12%"
          tint="from-[#ffe9f1] to-[#ffc6db]"
          tilt="0deg"
          delay="-1s"
        />
      </div>

      {/* a customer's list landing in the seller's WhatsApp */}
      <div className="absolute top-[1%] left-[1%] z-20">
        <div
          className="flex animate-drift items-center gap-1.5 rounded-2xl rounded-bl-sm bg-[#25d366] px-2.5 py-1.5 text-[0.66em] font-bold whitespace-nowrap text-white shadow-[0_6px_17px_-6px_rgb(0_60_30/.27)]"
          style={{ "--tilt": "-4deg", animationDelay: "-3s" } as React.CSSProperties}
        >
          <WhatsAppIcon className="size-[1.25em]" />2 items · ₦47,000
        </div>
      </div>

      {/* the one link */}
      <div className="absolute bottom-0 left-1/2 z-20 -translate-x-1/2">
        <span className="absolute inset-0 animate-ping-slow rounded-full bg-white/30" />
        <div className="relative flex items-center gap-2 rounded-lg bg-white py-1.5 pr-1.5 pl-2 text-[#1d1838] shadow-[0_8px_21px_-8px_rgb(20_8_60/.27)]">
          <LogoMark className="size-6" />
          <span className="text-[0.78em] font-bold whitespace-nowrap">
            <span className="text-[#5b34d9]">@amaka-styles</span>
          </span>
          <span className="grid size-6 place-items-center rounded-full bg-[#5b34d9] text-white">
            <Check className="size-3.5" strokeWidth={3} />
          </span>
        </div>
      </div>

      <Sparkle className="top-[44%] left-[30%] size-3 text-[#ffd166]" delay="-0.4s" />
      <Sparkle className="top-[4%] right-[24%] size-4 text-white" delay="-1.6s" />
      <Sparkle className="right-[0%] bottom-[16%] size-3 text-white" delay="-2.2s" />
      <Sparkle className="bottom-[22%] left-[4%] size-4 text-[#ffd166]" delay="-1s" />
    </div>
  );
}
