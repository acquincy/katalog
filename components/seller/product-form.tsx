"use client";

import { useRouter } from "next/navigation";
import { Camera, Eye, EyeOff, ImagePlus, Minus, Plus, Star, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, saveProduct } from "@/app/actions";
import { PriceTag, Stamp } from "@/components/catalogue";
import { ConfirmButton } from "@/components/confirm-button";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { initials, mediaPath } from "@/lib/catalog";
import { formatNaira, koboToInput, parseNairaToKobo } from "@/lib/money";
import { shrinkImage } from "@/lib/shrink-image";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 6;
const MAX_DETAILS = 600;

type Photo =
  | { kind: "saved"; name: string }
  | { kind: "new"; key: string; file: File; preview: string };

type OptionRow = { key: string; id?: string; name: string; price: string; stock: string };

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

/** One tap fills in the usual options, so nobody types "Size 8, Size 10..." by hand. */
const PRESETS: { label: string; names: string[] }[] = [
  { label: "S · M · L · XL", names: ["S", "M", "L", "XL"] },
  { label: "Sizes 8-16", names: ["Size 8", "Size 10", "Size 12", "Size 14", "Size 16"] },
  { label: "Shoes 38-45", names: ["38", "39", "40", "41", "42", "43", "44", "45"] },
  { label: "Colours", names: ["Black", "White", "Red", "Blue"] },
];

const photoUrl = (p: Photo) => (p.kind === "saved" ? mediaPath(p.name) : p.preview);

function Section({
  title,
  hint,
  action,
  children,
  className,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-3xl bg-card p-4 shadow-soft ring-1 ring-foreground/5 sm:p-5", className)}>
      <div className="mb-4 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold tracking-tight">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ProductForm({ product, categories = [] }: { product?: Product; categories?: string[] }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [dragging, setDragging] = useState(false);

  const [photos, setPhotos] = useState<Photo[]>(
    () => product?.images.map((name) => ({ kind: "saved", name })) ?? [],
  );
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? koboToInput(product.price_kobo) : "");
  const [was, setWas] = useState(product?.compare_at_kobo ? koboToInput(product.compare_at_kobo) : "");
  const [category, setCategory] = useState(product?.category ?? "");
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

  async function addPhotos(list: FileList | File[] | null) {
    if (!list) return;
    const room = MAX_PHOTOS - photos.length;
    const picked = Array.from(list).filter((f) => f.type.startsWith("image/"));
    if (picked.length > room) toast.info(`${MAX_PHOTOS} photos max`);
    const added: Photo[] = [];
    for (const file of picked.slice(0, room)) {
      const small = await shrinkImage(file);
      added.push({ kind: "new", key: nextKey(), file: small, preview: URL.createObjectURL(small) });
    }
    setPhotos((current) => [...current, ...added]);
    if (fileInput.current) fileInput.current.value = "";
    if (cameraInput.current) cameraInput.current.value = "";
  }

  function removePhoto(index: number) {
    setPhotos((current) => {
      const photo = current[index];
      if (photo?.kind === "new") URL.revokeObjectURL(photo.preview);
      return current.filter((_, i) => i !== index);
    });
  }

  function makeCover(index: number) {
    setPhotos((current) => [current[index], ...current.filter((_, i) => i !== index)]);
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

  function addPreset(names: string[]) {
    setOptions((rows) => {
      const have = new Set(rows.map((r) => r.name.trim().toLowerCase()));
      const fresh = names
        .filter((n) => !have.has(n.toLowerCase()))
        .map((n) => ({ key: nextKey(), name: n, price: "", stock: "" }));
      return [...rows.filter((r) => r.name.trim() !== ""), ...fresh].slice(0, 20);
    });
  }

  /* ---------- what the customer will see ---------- */

  const priceKobo = parseNairaToKobo(price);
  const wasKobo = parseNairaToKobo(was);
  const optionPrices = options
    .filter((o) => o.name.trim())
    .map((o) => (o.price ? parseNairaToKobo(o.price) : priceKobo))
    .filter((n): n is NonNullable<typeof n> => n !== null);
  const lowest = optionPrices.length > 0 ? Math.min(...optionPrices) : priceKobo;
  const range = new Set(optionPrices).size > 1;
  const saleOn = wasKobo !== null && lowest !== null && wasKobo > lowest;
  const off = saleOn ? Math.floor(((wasKobo - lowest) * 100) / wasKobo) : null;
  const wasTooLow = was !== "" && wasKobo !== null && priceKobo !== null && wasKobo <= priceKobo;
  const stockCount = options.length > 0 ? null : stock === "" ? null : Number(stock);
  const soldOut = options.length === 0 && stockCount === 0;

  const suggestions = useMemo(() => {
    const own = categories.filter((c) => c.toLowerCase() !== category.trim().toLowerCase());
    return own.slice(0, 8);
  }, [categories, category]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (wasTooLow) {
      toast.error("Old price must be higher");
      return;
    }
    const form = new FormData();
    if (product) form.set("id", product.id);
    form.set("name", name);
    form.set("price", price);
    form.set("compare_at", was);
    form.set("category", category);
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
    // The order the seller arranged (the cover first): saved photos by name, new ones by upload position.
    let nextNew = 0;
    form.set(
      "order",
      JSON.stringify(photos.map((p) => (p.kind === "saved" ? `saved:${p.name}` : `new:${nextNew++}`))),
    );

    start(async () => {
      const result = await saveProduct(form);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      if (result.created) {
        // Straight to sharing: adding a product is only half the job.
        router.push(`/?added=${result.id}`);
      } else {
        toast.success("Saved");
        router.push("/");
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
      toast.success("Deleted", { description: product.name });
      router.push("/");
    });
  }

  const hasOptions = options.length > 0;
  const cover = photos[0];

  const preview = (
    <div className="rounded-3xl bg-card p-4 shadow-soft ring-1 ring-foreground/5 sm:p-5">
      <div className="mb-3 flex items-center gap-2">
        <Eye className="size-4 text-primary" />
        <h2 className="text-sm font-bold">How customers see it</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-background p-3">
        <div>
          <div className="relative overflow-hidden rounded-2xl bg-muted">
            {cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl(cover)}
                alt=""
                className={cn("aspect-square w-full object-cover", soldOut && "opacity-60 grayscale")}
              />
            ) : (
              <div className="grid aspect-square place-items-center bg-linear-to-br from-[oklch(0.94_0.04_293)] to-[oklch(0.9_0.07_293)] text-2xl font-extrabold text-primary">
                {initials(name || "?")}
              </div>
            )}
            <div className="absolute top-2 left-2">
              {soldOut ? <Stamp tone="dark">Sold out</Stamp> : off !== null && off >= 1 && <Stamp>-{off}%</Stamp>}
            </div>
            {!hasOptions && !soldOut && (
              <span className="absolute right-2 bottom-2 grid size-8 place-items-center rounded-lg bg-white text-primary shadow-soft">
                <Plus className="size-4" strokeWidth={2.6} />
              </span>
            )}
          </div>
          <p className={cn("mt-2 line-clamp-2 text-[0.8rem] leading-snug font-medium", !name && "text-muted-foreground")}>
            {name || "Product name"}
          </p>
          <PriceTag size="sm" was={saleOn ? wasKobo : null} className="mt-0.5">
            {lowest === null ? "₦0" : `${range ? "From " : ""}${formatNaira(lowest)}`}
          </PriceTag>
        </div>
        {/* a faded neighbour, so the card is seen in its grid */}
        <div aria-hidden className="opacity-35">
          <div className="aspect-square rounded-2xl bg-muted" />
          <div className="mt-2 h-3 w-3/4 rounded bg-muted" />
          <div className="mt-1.5 h-3 w-1/3 rounded bg-muted" />
        </div>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        {active ? (
          <>
            <span className="size-2 rounded-full bg-success" /> Live in your shop once saved
          </>
        ) : (
          <>
            <EyeOff className="size-3.5" /> Hidden: only you can see it
          </>
        )}
      </p>
    </div>
  );

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="flex min-w-0 flex-col gap-4">
        {/* ---------- photos ---------- */}
        <Section
          title="Photos"
          hint={
            photos.length === 0 ? `Up to ${MAX_PHOTOS}` : `${photos.length}/${MAX_PHOTOS} · first is the cover`
          }
        >
          <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => addPhotos(e.target.files)}
          />
          {photos.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                void addPhotos(e.dataTransfer.files);
              }}
              className={cn(
                "flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-input bg-secondary/40 px-4 py-8 text-center transition-colors",
                dragging && "border-primary bg-secondary",
              )}
            >
              <span className="grid size-16 place-items-center rounded-3xl bg-card text-primary shadow-soft">
                <ImagePlus className="size-8" />
              </span>
              <div>
                <p className="font-bold">Add product photos</p>
              </div>
              <div className="grid w-full max-w-sm grid-cols-2 gap-2 md:max-w-56 md:grid-cols-1">
                <Button type="button" size="touch" className="md:hidden" onClick={() => cameraInput.current?.click()}>
                  <Camera /> Camera
                </Button>
                <Button type="button" size="touch" variant="outline" onClick={() => fileInput.current?.click()}>
                  <ImagePlus /> <span className="md:hidden">Gallery</span>
                  <span className="hidden md:inline">Choose photos</span>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {photos.map((photo, index) => (
                <div
                  key={photo.kind === "saved" ? photo.name : photo.key}
                  className={cn(
                    "group relative aspect-square overflow-hidden rounded-2xl bg-muted",
                    index === 0 && "col-span-2 row-span-2 ring-2 ring-primary ring-offset-2 ring-offset-card",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photoUrl(photo)} alt={`Photo ${index + 1}`} className="size-full object-cover" />
                  {index === 0 ? (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white">
                      <Star className="size-3 fill-current" /> Cover
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeCover(index)}
                      className="absolute inset-x-1.5 bottom-1.5 rounded-lg bg-black/55 py-1 text-[11px] font-semibold text-white backdrop-blur"
                    >
                      Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removePhoto(index)}
                    aria-label={`Remove photo ${index + 1}`}
                    className="absolute top-1.5 right-1.5 grid size-8 place-items-center rounded-lg bg-black/55 text-white backdrop-blur"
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
                  className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-input bg-secondary/40 text-primary transition-colors hover:bg-secondary"
                >
                  <span className="flex flex-col items-center gap-1 text-xs font-semibold">
                    <Plus className="size-6" /> Add
                  </span>
                </button>
              )}
            </div>
          )}
        </Section>

        {/* ---------- name, price, category ---------- */}
        <Section title="Product">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ankara wrap dress"
                maxLength={80}
                required
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="next"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="price">Price</Label>
                <MoneyInput id="price" value={price} onValueChange={setPrice} required className="h-12 text-xl" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="was" className="flex items-center gap-1.5">
                  Old price
                  {off !== null && off >= 1 && (
                    <span className="rounded-lg bg-stamp/10 px-1.5 py-px text-[11px] font-bold text-stamp">
                      -{off}%
                    </span>
                  )}
                </Label>
                <MoneyInput
                  id="was"
                  value={was}
                  onValueChange={setWas}
                  placeholder="Optional"
                  aria-invalid={wasTooLow || undefined}
                  className="h-12 text-xl placeholder:text-base placeholder:font-normal"
                />
              </div>
            </div>
            {wasTooLow && (
              <p className="-mt-2 text-xs font-medium text-destructive">The old price should be higher.</p>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="category">
                Category <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Dresses, Bags, Wigs"
                maxLength={30}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="next"
              />
              {suggestions.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {suggestions.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className="h-8 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-foreground/80 hover:border-primary/40"
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Section>

        {/* On a phone the preview sits here, right after the things that change it most. */}
        <div className="lg:hidden">{preview}</div>

        {/* ---------- options ---------- */}
        <Section
          title="Sizes or colours"
          hint={hasOptions ? undefined : "S, M, L · red, black…"}
          action={
            <Button
              type="button"
              variant="secondary"
              size="touch-sm"
              onClick={() => setOptions((rows) => [...rows, { key: nextKey(), name: "", price: "", stock: "" }])}
            >
              <Plus /> Add
            </Button>
          }
        >
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => addPreset(p.names)}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-dashed border-primary/40 bg-secondary/50 px-3.5 text-xs font-semibold text-secondary-foreground hover:bg-secondary"
              >
                <Plus className="size-3.5" /> {p.label}
              </button>
            ))}
          </div>
          {hasOptions && (
            <>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_6.25rem_3.75rem_2.5rem] gap-1.5 px-1 text-xs font-semibold text-muted-foreground sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.7fr)_2.75rem] sm:gap-2">
                <span>Option</span>
                <span>Price</span>
                <span className="text-center">Qty</span>
              </div>
              <ul className="mt-1.5 flex flex-col gap-1.5 sm:gap-2">
                {options.map((row, index) => (
                  <li
                    key={row.key}
                    className="grid grid-cols-[minmax(0,1fr)_6.25rem_3.75rem_2.5rem] items-center gap-1.5 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.7fr)_2.75rem] sm:gap-2"
                  >
                    <Input
                      value={row.name}
                      onChange={(e) => updateOption(row.key, { name: e.target.value })}
                      placeholder={index === 0 ? "e.g. Size 10" : "Option"}
                      aria-label={`Option ${index + 1} name`}
                      maxLength={30}
                      className="h-11 px-3 font-semibold"
                    />
                    <MoneyInput
                      value={row.price}
                      onValueChange={(v) => updateOption(row.key, { price: v })}
                      placeholder="Same"
                      aria-label={`Option ${index + 1} price`}
                      className="h-11 pr-2 pl-7 text-base placeholder:font-normal sm:pl-9"
                    />
                    <Input
                      value={row.stock}
                      onChange={(e) => updateOption(row.key, { stock: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                      inputMode="numeric"
                      placeholder="Any"
                      aria-label={`Option ${index + 1} quantity`}
                      className="h-11 px-1 text-center"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-touch"
                      className="size-10 text-muted-foreground hover:text-destructive sm:size-11"
                      onClick={() => setOptions((rows) => rows.filter((r) => r.key !== row.key))}
                      aria-label={`Remove option ${index + 1}`}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>

        {/* ---------- stock ---------- */}
        {!hasOptions && (
          <Section title="How many do you have?" hint="Empty = always in stock">
            <div className="flex max-w-xs gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon-touch"
                className="size-12 rounded-full"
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
                aria-label="How many do you have"
                className="text-center text-lg font-bold placeholder:text-base placeholder:font-normal"
              />
              <Button
                type="button"
                variant="outline"
                size="icon-touch"
                className="size-12 rounded-full"
                onClick={() => stepStock(1)}
                aria-label="One more"
              >
                <Plus />
              </Button>
            </div>
          </Section>
        )}

        {/* ---------- details ---------- */}
        <Section title="Details">
          <Textarea
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. 100% cotton. Fits true to size. Ready in 2 days, delivery within Lagos."
            maxLength={MAX_DETAILS}
            aria-label="Details"
            className="min-h-28"
          />
          <p className="mt-1.5 text-right text-xs text-muted-foreground tabular-nums">
            {description.length}/{MAX_DETAILS}
          </p>
        </Section>

        <label className="flex cursor-pointer items-center gap-3 rounded-3xl bg-card p-4 shadow-soft ring-1 ring-foreground/5 sm:p-5">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-2xl",
              active ? "bg-success/12 text-success" : "bg-muted text-muted-foreground",
            )}
          >
            {active ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
          </span>
          <span className="flex-1">
            <span className="block font-bold">Show in my shop</span>
            <span className="block text-sm text-muted-foreground">
              {active ? "Visible to customers" : "Hidden from customers"}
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
            description="Can’t be undone"
            confirmLabel="Delete"
            onConfirm={remove}
          >
            <Trash2 /> Delete product
          </ConfirmButton>
        )}

        {/* Save stays under the thumb, above the tab bar. */}
        <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t bg-background/90 px-4 py-3 backdrop-blur-xl sm:-mx-5 sm:px-5 md:bottom-0 md:mx-0 md:rounded-2xl md:border md:px-3 lg:hidden">
          <Button type="submit" size="touch" className="w-full" disabled={pending}>
            {pending ? "Saving…" : product ? "Save changes" : "Save and share"}
          </Button>
        </div>
      </div>

      {/* Wide screens: the preview and Save stay in view while the form scrolls. */}
      <aside className="hidden lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-4">
        {preview}
        <Button type="submit" size="touch" className="h-13 w-full text-base" disabled={pending}>
          {pending ? "Saving…" : product ? "Save changes" : "Save and share"}
        </Button>
      </aside>
    </form>
  );
}
