"use client";

import { useCallback, useState } from "react";

/** A photo the seller just picked, with a preview URL made when it is picked. */
export function usePickedPhoto() {
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const pick = useCallback((file: File | null) => {
    setPhoto((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return file ? { file, url: URL.createObjectURL(file) } : null;
    });
  }, []);
  return { file: photo?.file ?? null, preview: photo?.url ?? null, pick };
}
