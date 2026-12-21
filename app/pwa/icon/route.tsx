import { clampSize, katalogIcon } from "@/lib/server/app-icon";

/** Katalog's home-screen icon: /pwa/icon?size=192, &maskable=1 for Android's shaped icons. */
export function GET(request: Request) {
  const url = new URL(request.url);
  return katalogIcon(clampSize(url.searchParams.get("size")), url.searchParams.get("maskable") === "1");
}
