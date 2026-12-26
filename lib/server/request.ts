import { headers } from "next/headers";
import { deviceName } from "@/lib/device";

/** Who a request came from, for counting tries. On Vercel these headers are set by Vercel itself. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

/** The browser and device it came from, for "you just logged in". GATE: IDEA-WP-22-23 */
export const clientDevice = async (): Promise<string> => deviceName((await headers()).get("user-agent"));

/** Cookies are https-only everywhere but on a plain http address, which is only ever a local one. */
export async function isHttps(): Promise<boolean> {
  const h = await headers();
  const proto = h.get("x-forwarded-proto") ?? (h.get("origin")?.startsWith("https:") ? "https" : "http");
  return proto.split(",")[0].trim() === "https";
}
