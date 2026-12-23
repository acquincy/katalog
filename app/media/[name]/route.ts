import { isAdmin } from "@/lib/server/admin-auth";
import { getPhoto, PHOTO_TYPES, photoExt, photoTag } from "@/lib/server/media-storage";
import { isPhotoTakenDown } from "@/lib/server/moderation-store";
import { isPhotoInUse, ownsPhoto } from "@/lib/server/store";

// never kept: a photo that was taken down may be put back
const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

/**
 * Serves uploaded photos from the bucket. Names are generated ids, so a file never changes
 * once written, and Vercel keeps a copy near the customer; taking a photo down clears that
 * copy (app/admin/actions.ts), and an hour is the longest one could outlive it. A photo that
 * was taken down is shown only to the admin and to the seller it belongs to, and one that is
 * on no product or profile any more only to the admin: the admin screens cannot list it, so
 * nobody could take it down.
 * GATE: IDEA-WP-22-18, IDEA-WP-22-19
 */
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const ext = photoExt(name);
  if (!ext) return notFound();
  const [takenDown, inUse] = await Promise.all([isPhotoTakenDown(name), isPhotoInUse(name)]);
  const open = inUse && !takenDown;
  if (!open && !(await isAdmin()) && !(await ownsPhoto(name))) return notFound();
  const photo = await getPhoto(name);
  if (!photo) return notFound();
  return new Response(photo, {
    headers: {
      "Content-Type": PHOTO_TYPES[ext],
      "X-Content-Type-Options": "nosniff",
      ...(open
        ? { "Cache-Control": "public, max-age=31536000, immutable", "Vercel-CDN-Cache-Control": "max-age=3600", "Vercel-Cache-Tag": photoTag(name) }
        : { "Cache-Control": "private, no-store" }),
    },
  });
}
