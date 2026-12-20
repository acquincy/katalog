"use client";

import { useRouter } from "next/navigation";
import { ImagePlus, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { deleteProduct, saveProduct } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { mediaPath } from "@/lib/catalog";
import { koboToInput } from "@/lib/money";
import { shrinkImage } from "@/lib/shrink-image";
import type { Product } from "@/lib/types";

const MAX_PHOTOS = 6;

type Photo =
  | { kind: "saved"; name: string }
  | { kind: "new"; key: string; file: File; preview: string };

type OptionRow = { key: string; id?: string; name: string; price: string; stock: string };

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const [photos, setPhotos] = useState<Photo[]>(
    () => product?.images.map((name) => ({ kind: "saved", name })) ?? [],
  );
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? koboToInput(product.price_kobo) : "");
  const [stock, setStock] = useState(product?.stock == null ? "" : String(product.stock));
  const [description, setDescription] = useState(product?.description ?? "");
  const [active, setActive] = useState(product?.is_active ?? true);
  const [options, setOptions] = useState<OptionRow[]>(
    () =>
      product?.variants.map((v) => ({
        key: nextKey(),
        id: v.id,
        name: v.name,
        price: v.price_kobo === null ? "" : koboToInput(v.price_kobo),
        stock: v.stock === null ? "" : String(v.stock),
      })) ?? [],
  );

  // Free the preview URLs when the form goes away.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(
    () => () => {
      for (const p of photosRef.current) if (p.kind === "new") URL.revokeObjectURL(p.preview);
    },
    [],
  );

  async function addPhotos(list: FileList | null) {
    if (!list) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (picked.length > room) toast.info(`A product can have up to ${MAX_PHOTOS} photos.`);
    const added: Photo[] = [];
    for (const file of picked.slice(0, room)) {
      const small = await shrinkImage(file);
      added.push({ kind: "new", key: nextKey(), file: small, preview: URL.createObjectURL(small) });
    }
    setPhotos((current) => [...current, ...added]);
    if (fileInput.current) fileInput.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const photo = current[index];
      if (photo?.kind === "new") URL.revokeObjectURL(photo.preview);
      return current.filter((_, i) => i !== index);
    });
  }

  function stepStock(delta: number) {
    setStock((current) => {
      const n = current === "" ? 0 : Number.parseInt(current, 10) || 0;
      return String(Math.max(0, n + delta));
    });
  }

  function updateOption(key: string, patch: Partial<OptionRow>) {
    setOptions((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const form = new FormData();
    if (product) form.set("id", product.id);
    form.set("name", name);
    form.set("price", price);
    form.set("stock", options.length > 0 ? "" : stock);
    form.set("description", description);
    if (active) form.set("is_active", "on");
    form.set(
      "variants",
      JSON.stringify(options.map(({ id, name, price, stock }) => ({ id, name, price, stock }))),
    );
    for (const photo of photos) {
      if (photo.kind === "saved") form.append("keep", photo.name);
      else form.append("photos", photo.file);
    }

    start(async () => {
      const result = await saveProduct(form);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.created) {
        // Straight to sharing: adding a product is only half the job.
        router.push(`/products?added=${result.id}`);
      } else {
        toast.success("Saved");
        router.push("/products");
      }
    });
  }

  function remove() {
    if (!product) return;
    start(async () => {
      const result = await deleteProduct(product.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${product.name} deleted`);
      router.push("/products");
    });
  }

  const hasOptions = options.length > 0;

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-6 lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-8"
    >
      {/* Photos: on a wide screen they stay put on the left while the fields scroll. */}
      <section className="lg:sticky lg:top-22">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => addPhotos(e.target.files)}
        />
        {photos.length === 0 ? (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="hatch flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-input bg-card text-foreground lg:aspect-square"
          >
            <span className="grid size-14 place-items-center rounded-2xl bg-tag text-tag-foreground">
              <ImagePlus className="size-7" />
            </span>
            <span className="font-heading text-lg font-bold">Add photos</span>
            <span className="text-sm text-muted-foreground">Take one or pick from your gallery</span>
          </button>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            {photos.map((photo, index) => (
              <div
                key={photo.kind === "saved" ? photo.name : photo.key}
                className="relative aspect-square overflow-hidden rounded-2xl bg-muted"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.kind === "saved" ? mediaPath(photo.name) : photo.preview}
                  alt={`Photo ${index + 1}`}
                  className="size-full object-cover"
                />
                {index === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-medium text-white">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removePhoto(index)}
                  aria-label={`Remove photo ${index + 1}`}
                  className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-black/65 text-white"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                aria-label="Add another photo"
                className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-input bg-card text-foreground"
              >
                <Plus className="size-7" />
              </button>
            )}
          </div>
        )}
      </section>

      <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="name">What are you selling?</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ankara wrap dress"
            maxLength={80}
            required
            autoComplete="off"
            enterKeyHint="next"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="price">Price</Label>
          <MoneyInput id="price" big value={price} onValueChange={setPrice} required />
        </div>

        {!hasOptions && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="stock">How many do you have?</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon-touch"
                className="size-12"
                onClick={() => stepStock(-1)}
                aria-label="One fewer"
              >
                <Minus />
              </Button>
              <Input
                id="stock"
                value={stock}
                onChange={(e) => setStock(e.target.value.replace(/\D/g, "").slice(0, 6))}
                inputMode="numeric"
                placeholder="Not counting"
                className="text-center font-heading text-lg font-bold placeholder:font-sans placeholder:text-base placeholder:font-normal"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-touch"
                className="size-12"
                onClick={() => stepStock(1)}
                aria-label="One more"
              >
                <Plus />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Leave it empty if you never run out. At 0 it shows as sold out.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="description">
            Details <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Fabric, sizes, delivery time - what a customer would ask."
            maxLength={600}
          />
        </div>
      </section>

      {/* Options (variants) */}
      <section className="rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <h2 className="font-sans text-base font-semibold tracking-normal">Sizes or colours</h2>
            <p className="text-sm text-muted-foreground">
              {hasOptions ? "Customers pick one of these." : "Add options if this comes in more than one kind."}
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="touch-sm"
            onClick={() =>
              setOptions((rows) => [...rows, { key: nextKey(), name: "", price: "", stock: "" }])
            }
          >
            <Plus /> Add
          </Button>
        </div>
        {hasOptions && (
          <ul className="mt-4 flex flex-col gap-3">
            {options.map((row, index) => (
              <li key={row.key} className="flex flex-col gap-2 rounded-xl bg-muted/60 p-3">
                <div className="flex gap-2">
                  <Input
                    value={row.name}
                    onChange={(e) => updateOption(row.key, { name: e.target.value })}
                    placeholder={index === 0 ? "e.g. Size 10" : "Option name"}
                    aria-label={`Option ${index + 1} name`}
                    maxLength={30}
                    className="h-11"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-touch"
                    onClick={() => setOptions((rows) => rows.filter((r) => r.key !== row.key))}
                    aria-label={`Remove option ${index + 1}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <MoneyInput
                    value={row.price}
                    onValueChange={(v) => updateOption(row.key, { price: v })}
                    placeholder={price || "Same price"}
                    aria-label={`Option ${index + 1} price`}
                    className="h-11 text-base"
                  />
                  <Input
                    value={row.stock}
                    onChange={(e) =>
                      updateOption(row.key, { stock: e.target.value.replace(/\D/g, "").slice(0, 6) })
                    }
                    inputMode="numeric"
                    placeholder="How many?"
                    aria-label={`Option ${index + 1} stock`}
                    className="h-11"
                  />
                </div>
              </li>
            ))}
            <p className="text-xs text-muted-foreground">
              Leave a price empty to use the main price. Leave &ldquo;how many&rdquo; empty if you are not counting.
            </p>
          </ul>
        )}
      </section>

      <label className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
        <span className="flex-1">
          <span className="block font-semibold">Show in my shop</span>
          <span className="block text-sm text-muted-foreground">
            {active ? "Customers can see this in your shop." : "Hidden. Only you can see it."}
          </span>
        </span>
        <Switch checked={active} onCheckedChange={setActive} />
      </label>

      {product && (
        <ConfirmButton
          variant="destructive"
          size="touch-sm"
          disabled={pending}
          title={`Delete ${product.name}?`}
          description="It disappears from your shop and its link stops working."
          confirmLabel="Delete product"
          onConfirm={remove}
        >
          <Trash2 /> Delete product
        </ConfirmButton>
      )}

      {/* Save stays under the thumb, above the tab bar. */}
      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:rounded-2xl md:border md:px-3">
        <Button type="submit" size="touch" className="w-full" disabled={pending}>
          {pending ? "Saving…" : product ? "Save changes" : "Save and share"}
        </Button>
      </div>
      </div>
    </form>
  );
}
