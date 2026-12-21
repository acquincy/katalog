import { ImageResponse } from "next/og";
import { samplePhotoKey, samplePhotoSvg } from "@/lib/sample-photos";

/** The dummy studio photos of the sample products, as 800px PNGs. */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const key = samplePhotoKey(name);
  const svg = key && samplePhotoSvg(key);
  if (!svg) return new Response("Not found", { status: 404 });
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={src} width={800} height={800} />
      </div>
    ),
    { width: 800, height: 800, headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
  );
}
