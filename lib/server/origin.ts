import { headers } from "next/headers";

/**
 * The address customers will open. Set KATALOG_PUBLIC_URL when the app sits
 * behind a tunnel or a real domain; otherwise it is whatever host this request used.
 */
export async function getOrigin(): Promise<string> {
  const fixed = process.env.KATALOG_PUBLIC_URL?.replace(/\/+$/, "");
  if (fixed) return fixed;
  // Emailed links are never built from what a request says its address is.
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (process.env.VERCEL_ENV === "production" && vercel) return `https://${vercel}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (/^(localhost|127\.|10\.|192\.168\.|172\.)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

export function isLocalOnly(origin: string): boolean {
  return /\/\/(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(origin);
}
