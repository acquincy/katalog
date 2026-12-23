/** Vercel takes 4.5 MB a request: five photos of this size and the words. GATE: IDEA-WP-22-19 */
export const MAX_PHOTO_BYTES = 800 * 1024;
export const MAX_UPLOAD_BYTES = 4.2 * 1024 * 1024;

/**
 * Shrinks a camera photo in the browser before upload. Phone photos are 3-8 MB;
 * customers on mobile data should not have to download that, and neither should the upload.
 */
export async function shrinkImage(file: File, maxEdge = 1280): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const at = (quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    let blob = await at(0.82);
    // a very busy picture: a little softer, so five of them still fit in one save
    for (const quality of [0.7, 0.55, 0.4]) if (blob && blob.size > MAX_PHOTO_BYTES) blob = await at(quality);
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}
