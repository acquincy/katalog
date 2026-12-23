"use client";

import Script from "next/script";
import { useCallback, useRef, useState } from "react";

/**
 * Cloudflare's check that a person is asking (lib/server/human.ts). It shows nothing unless
 * Cloudflare wants a tap. Without a site key, as on your own machine, it is not there at all.
 * GATE: IDEA-WP-22-19
 */
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

type Turnstile = {
  render(box: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

export function useHumanCheck(action: "sign-up" | "reset-password") {
  const [token, setToken] = useState("");
  const box = useRef<HTMLDivElement | null>(null);
  const widget = useRef<string | null>(null);

  const draw = useCallback(() => {
    if (!box.current || widget.current !== null || !window.turnstile) return;
    widget.current = window.turnstile.render(box.current, {
      sitekey: SITE_KEY,
      action,
      theme: "light",
      size: "flexible",
      appearance: "interaction-only",
      callback: setToken,
      "expired-callback": () => setToken(""),
      "error-callback": () => setToken(""),
    });
  }, [action]);

  const place = useCallback(
    (node: HTMLDivElement | null) => {
      box.current = node;
      if (node) return draw(); // the script may already be here from another screen
      if (widget.current !== null) window.turnstile?.remove(widget.current);
      widget.current = null;
    },
    [draw],
  );

  return {
    token,
    ready: !SITE_KEY || token !== "",
    /** A token works once: get another after every try. */
    again() {
      setToken("");
      if (widget.current !== null) window.turnstile?.reset(widget.current);
    },
    check: SITE_KEY ? (
      <>
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={draw} />
        <div ref={place} className="mt-4 empty:mt-0" />
      </>
    ) : null,
  };
}
