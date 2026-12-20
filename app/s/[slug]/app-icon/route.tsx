import { clampSize, shopIcon } from "@/lib/server/app-icon";
import { getPublicShop } from "@/lib/server/store";

/** A shop's home-screen icon: its profile photo, or its initials. /s/<slug>/app-icon?size=192 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const data = await getPublicShop(slug);
  if (!data) return new Response("Not found", { status: 404 });
  return shopIcon(data.shop, clampSize(new URL(request.url).searchParams.get("size")));
}
