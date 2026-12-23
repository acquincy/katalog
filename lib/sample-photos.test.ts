import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findCategory } from "./categories";
import { mediaPath } from "./catalog";
import { samplePhotoKey, samplePhotoPath } from "./sample-photos";
import { sampleProducts } from "./server/sample";
import type { Shop } from "./types";

const onDisk = (url: string) => existsSync(path.join(process.cwd(), "public", url));

describe("sample photos", () => {
  const products = sampleProducts({ id: "shop" } as Shop, "2026-12-22T08:00:00.000Z");

  it("gives every sample product a photo that is there, in both sizes", () => {
    expect(products).toHaveLength(10);
    for (const { images } of products) {
      const key = samplePhotoKey(images[0]);
      expect(key).not.toBeNull();
      expect(onDisk(mediaPath(images[0]))).toBe(true);
      expect(onDisk(samplePhotoPath(key!, true))).toBe(true);
    }
    expect(new Set(products.map((p) => p.images[0])).size).toBe(10);
  });

  it("keeps samples in ready-made categories, numbered P1 up", () => {
    expect(products.every((p) => findCategory(p.category))).toBe(true);
    expect(products.map((p) => p.code)).toEqual(products.map((_, i) => `P${i + 1}`));
  });

  it("still finds a photo for names saved before the photos, and leaves uploads alone", () => {
    expect(mediaPath("sample-dress.png")).toBe("/samples/shirt.jpg");
    expect(mediaPath("sample-heels.png")).toBe("/samples/heels.jpg");
    expect(mediaPath("01a28ef9-5ad0-7fe8-a966-311d73879d58.jpg")).toBe("/media/01a28ef9-5ad0-7fe8-a966-311d73879d58.jpg");
    expect(samplePhotoKey("sample-constructor.png")).toBeNull();
  });
});
