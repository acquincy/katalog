"use client";

import { useEffect } from "react";
import { useOffline } from "next/offline";
import { WifiOff } from "lucide-react";

/**
 * Registers public/sw.js (production builds only, so development always shows
 * fresh code) and shows a slim banner while the phone is offline.
 * GATE: IDEA-WP-22-4
 */
export function ServiceWorker() {
  const offline = useOffline();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);

  if (!offline) return null;
  return (
    <div
      role="status"
      className="pt-safe fixed inset-x-0 top-0 z-[70] flex justify-center px-3 pointer-events-none"
    >
      <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-soft">
        <WifiOff className="size-4" /> You are offline. We will retry when you are back.
      </p>
    </div>
  );
}
