"use client";

import { usePathname } from "next/navigation";
import { Sticker } from "@/components/sticker";

/**
 * The welcome under the headline on the sign-in band. Only the sign-in screen
 * carries it; sign-up and verify keep the band short so the form sits higher.
 */
export function AuthIntro() {
  const signIn = usePathname() === "/sign-in";
  return (
    <div className={signIn ? "block" : "hidden lg:block"}>
      <p className="mt-2 max-w-[22.5rem] text-[13px] leading-snug text-white lg:mx-auto lg:mt-4 lg:max-w-sm lg:text-center lg:text-base">
        Glad you’re here. Share your shop on WhatsApp, Instagram or TikTok, and customers come to your DM.
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-2.5 lg:justify-center">
        <Sticker className="-rotate-3">@amaka-styles</Sticker>
        <Sticker tone="white" tilt={false} className="rotate-2">
          Share anywhere
        </Sticker>
      </div>
    </div>
  );
}
