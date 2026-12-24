"use client";

import { useRouter } from "next/navigation";
import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, saveProduct } from "@/app/actions";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectField, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { countWords, isSoldOut, MAX_DESCRIPTION_CHARS, MAX_DESCRIPTION_WORDS, mediaPath } from "@/lib/catalog";
import { cleanOptions, findCategory, MAX_OPTION_LENGTH, MAX_OPTIONS, orderOptions, PRODUCT_CATEGORIES } from "@/lib/categories";
import { koboToInput } from "@/lib/money";
import { MAX_UPLOAD_BYTES, shrinkImage } from "@/lib/shrink-image";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_PHOTOS = 5;

type Photo =
  | { kind: "saved"; name: string }
  | { kind: "new"; key: string; file: File; preview: string };

let keySeq = 0;
const nextKey = () => `k${++keySeq}`;

const photoUrl = (p: Photo) => (p.kind === "saved" ? mediaPath(p.name) : p.preview);

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

// GATE: IDEA-WP-22-5 - the form asks for photos, name, price, category, the sizes
// the product comes in, and a description; a saved product also gets a Sold out
// switch. Sizes are stored as the product's variants. Old price and hidden/shown
// stay as they are on a saved product.
export function ProductForm({ product, onCreated }: { product?: Product; onCreated?: () => void }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  const [photos, setPhotos] = useState<Photo[]>(
    () => product?.images.map((name) => ({ kind: "saved", name })) ?? [],
  );
  const [name, setName] = useState(product?.name ?? "");
  const [price, setPrice] = useState(product ? koboToInput(product.price_kobo) : "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(() => findCategory(product?.category)?.name ?? product?.category?.trim() ?? "");
  /** the sizes this product comes in, as picked or typed */
  const [options, setOptions] = useState<string[]>(() => product?.variants.map((v) => v.name) ?? []);
  const [adding, setAdding] = useState(false);
  const [own, setOwn] = useState("");
  const [soldOut, setSoldOut] = useState(() => (product ? isSoldOut(product) : false));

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
    if (picked.length > room) toast.info(`${MAX_PHOTOS} photos max`);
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

  /* ---------- category and sizes ---------- */

  const preset = findCategory(category);
  // a category from before the list existed still shows, so saving does not lose it
  const categories = preset || !category ? PRODUCT_CATEGORIES.map((c) => c.name) : [category, ...PRODUCT_CATEGORIES.map((c) => c.name)];
  // the ready-made sizes for the category, then any the seller added themselves
  const chips = [...(preset?.options ?? []), ...options.filter((o) => !(preset?.options ?? []).some((p) => same(p, o)))];
  const picked = (option: string) => options.some((o) => same(o, option));

  function pickCategory(next: string) {
    if (next === category) return;
    // sizes from the old category's list do not carry over; the seller's own do
    const old = preset?.options ?? [];
    setOptions((current) => current.filter((o) => !old.some((p) => same(p, o))));
    setCategory(next);
  }

  function toggleOption(option: string) {
    if (picked(option)) return setOptions((current) => current.filter((o) => !same(o, option)));
    if (options.length >= MAX_OPTIONS) return void toast.info(`${MAX_OPTIONS} options max`);
    setOptions((current) => [...current, option]);
  }

  function addOwn() {
    const [value] = cleanOptions([own]);
    if (!value) return;
    if (!picked(value)) {
      if (options.length >= MAX_OPTIONS) return void toast.info(`${MAX_OPTIONS} options max`);
      // tapping a ready-made size and typing it are the same thing
      setOptions((current) => [...current, preset?.options.find((p) => same(p, value)) ?? value]);
    }
    setOwn("");
    setAdding(false);
  }

  /* ---------- description ---------- */

  const words = countWords(description);
  const tooLong = words > MAX_DESCRIPTION_WORDS;

  function changeDescription(next: string) {
    // Typing stops at the limit; a longer saved description can still be cut down.
    const count = countWords(next);
    if (count > MAX_DESCRIPTION_WORDS && count > words) return;
    setDescription(next);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (tooLong) {
      toast.error(`Description: ${MAX_DESCRIPTION_WORDS} words max`);
      return;
    }
    // only when this browser could not shrink a photo
    if (photos.reduce((sum, p) => sum + (p.kind === "new" ? p.file.size : 0), 0) > MAX_UPLOAD_BYTES) {
      toast.error("Photos too large. Remove one");
      return;
    }
    const form = new FormData();
    if (product) form.set("id", product.id);
    form.set("name", name);
    form.set("price", price);
    form.set("description", description);
    form.set("category", category);
    form.set("options", JSON.stringify(orderOptions(category, options)));
    if (product && soldOut) form.set("sold_out", "on");
    for (const photo of photos) {
      if (photo.kind === "saved") form.append("keep", photo.name);
      else form.append("photos", photo.file);
    }
    // The order shown (the first is the cover): saved photos by name, new ones by upload position.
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
      if (result.created) onCreated?.();
      // Every way out of this form ends on the dashboard; a new product opens its share
      // sheet there. GATE: IDEA-WP-22-17
      router.push(result.created ? `/?added=${result.id}` : "/");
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
      router.push("/");
    });
  }

  const full = photos.length >= MAX_PHOTOS;

  return (
    <div className="mx-auto flex w-full max-w-xl gap-14 lg:max-w-[58rem] lg:items-start">
      <form onSubmit={submit} className="flex min-w-0 flex-1 flex-col items-start gap-4">
        <div className="sticker flex w-[calc(100%-3px)] flex-col gap-[18px] rounded-xl bg-card p-3.5 sm:p-5">
          {/* ---------- photos: back on the left, "Add photos" on the right; the added ones in a strip below ---------- */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <BackLink href="/" />
              <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
              <Button type="button" variant="lavender" size="chip" disabled={full} onClick={() => fileInput.current?.click()} className="pl-2.5 text-sm">
                {!full && <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />}
                {full ? `${MAX_PHOTOS} photos` : "Add photos"}
              </Button>
            </div>
            {photos.length > 0 && (
              <ul className="no-scrollbar -mx-3.5 flex gap-2.5 overflow-x-auto px-3.5 sm:-mx-5 sm:px-5">
                {photos.map((photo, index) => (
                  <li key={photo.kind === "saved" ? photo.name : photo.key} className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoUrl(photo)}
                      alt={`Photo ${index + 1}`}
                      className="aspect-3/4 w-[84px] animate-pop-in rounded-lg border-[1.5px] border-ink bg-grape object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      aria-label={`Remove photo ${index + 1}`}
                      className="group/chip absolute -top-1 -right-1 grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="ink-line grid size-6 place-items-center rounded-full bg-card text-ink transition-transform group-active/chip:scale-90">
                        <X className="size-3.5" strokeWidth={2.6} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="next"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="price">Price</Label>
            <MoneyInput id="price" value={price} onValueChange={setPrice} required />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="category">Category</Label>
            <CategorySelect id="category" value={category} options={categories} onChange={pickCategory} />
          </div>

          {/* ---------- sizes: the ready-made set for the category, tap the ones you sell ---------- */}
          {(category || options.length > 0) && (
            <div className="flex flex-col gap-2">
              <div className="flex min-h-5 items-center justify-between gap-3">
                <span id="sizes-label" className="text-sm leading-none font-semibold">
                  {preset?.measure ?? "Options"}
                </span>
                {!adding && (
                  <Button type="button" variant="outline" size="chip" className="pl-2.5" onClick={() => setAdding(true)}>
                    <Plus aria-hidden strokeWidth={2.4} />
                    Add your own
                  </Button>
                )}
              </div>
              {chips.length > 0 ? (
                <div role="group" aria-labelledby="sizes-label" className="flex flex-wrap gap-1.5">
                  {chips.map((option) => {
                    const on = picked(option);
                    return (
                      <button
                        key={option.toLowerCase()}
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggleOption(option)}
                        className={cn(
                          "relative h-10 min-w-11 rounded-full px-3 text-sm font-bold outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-0.5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95",
                          on ? "bg-ink text-white" : "ink-line bg-card text-ink hover:bg-secondary",
                        )}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : (
                !adding && <p className="text-sm text-muted-foreground">No options</p>
              )}
              {adding && (
                <div className="flex gap-2">
                  <Input
                    value={own}
                    onChange={(e) => setOwn(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter adds the size; it must not save the whole product
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addOwn();
                      }
                    }}
                    maxLength={MAX_OPTION_LENGTH}
                    autoFocus
                    autoComplete="off"
                    enterKeyHint="done"
                    aria-label="Your own option"
                    placeholder={preset?.example ?? "Red, or Pack of 6"}
                    className="h-11 min-w-0 flex-1"
                  />
                  <Button type="button" variant="ink" size="touch" onClick={addOwn} disabled={!own.trim()}>
                    Add
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-touch"
                    aria-label="Cancel"
                    onClick={() => {
                      setOwn("");
                      setAdding(false);
                    }}
                  >
                    <X />
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              maxLength={MAX_DESCRIPTION_CHARS}
              value={description}
              onChange={(e) => changeDescription(e.target.value)}
              aria-invalid={tooLong || undefined}
              className="min-h-[5.25rem]"
            />
            <span className={cn("self-end text-xs text-muted-foreground tabular-nums", tooLong && "font-semibold text-destructive")}>
              {words}/{MAX_DESCRIPTION_WORDS} words
            </span>
          </div>

          {product && (
            <label className="flex min-h-11 items-center justify-between gap-3">
              <span className="text-sm font-semibold">Sold out</span>
              <Switch checked={soldOut} onCheckedChange={setSoldOut} aria-label="Sold out" />
            </label>
          )}
        </div>

        {product && (
          <ConfirmButton
            variant="destructive"
            size="touch-sm"
            disabled={pending}
            title={`Delete ${product.name}?`}
            description="Can’t be undone."
            confirmLabel="Delete"
            onConfirm={remove}
          >
            <Trash2 /> Delete
          </ConfirmButton>
        )}

        {/* Save stays under the thumb, pinned to the bottom of the screen. */}
        <div className="thumb-bar fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-ink bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
          <Button type="submit" size="touch" className="mx-auto flex w-full max-w-xl lg:max-w-[58rem]" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
        </div>
      </form>
      <ShelfPreview
        photo={photos[0] ? photoUrl(photos[0]) : null}
        name={name.trim()}
        price={price}
        description={description.trim()}
        soldOut={soldOut}
      />
    </div>
  );
}

/**
 * The form for a new product. The router keeps this screen in memory after the seller
 * leaves it, so once a product is saved the form is swapped for an empty one as the
 * screen goes away; otherwise the next "Add" opens on the product just saved. One that
 * was not saved yet stays as it was left.
 */
export function NewProductForm() {
  const [round, setRound] = useState(0);
  const created = useRef(false);
  useLayoutEffect(
    () => () => {
      if (!created.current) return;
      created.current = false;
      setRound((n) => n + 1);
    },
    [],
  );
  return <ProductForm key={round} onCreated={() => void (created.current = true)} />;
}

/** On wide screens, the card customers will see, changing as the seller types. */
function ShelfPreview({
  photo,
  name,
  price,
  description,
  soldOut,
}: {
  photo: string | null;
  name: string;
  price: string;
  description: string;
  soldOut: boolean;
}) {
  return (
    <aside aria-hidden className="sticky top-24 hidden w-[270px] shrink-0 lg:block">
      <div className="relative aspect-4/5 overflow-hidden rounded-[14px] bg-grape">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={photo} src={photo} alt="" className={cn("size-full animate-pop-in object-cover", soldOut && "opacity-60 grayscale")} />
        ) : (
          <span className="grid size-full place-items-center text-sm font-semibold text-muted-foreground">Your photo</span>
        )}
        {soldOut && (
          <span className="absolute bottom-3 left-3 flex h-8 animate-pop-in items-center rounded-full bg-ink px-3.5 text-sm font-semibold text-white">Sold out</span>
        )}
      </div>
      <p className="mt-3 flex items-baseline justify-between gap-3 text-base leading-snug font-bold">
        <span className={cn("truncate", !name && "text-muted-foreground")}>{name || "Product name"}</span>
        <span className="max-w-[60%] shrink-0 truncate tabular-nums">₦{price || "0"}</span>
      </p>
      <p className="mt-0.5 truncate text-[15px] text-muted-foreground">{description}</p>
    </aside>
  );
}

/** The category dropdown: a field that opens a list in a sticker card. */
function CategorySelect({
  id,
  value,
  options,
  onChange,
}: {
  id: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value || null} onValueChange={(next) => onChange(typeof next === "string" ? next : "")}>
      <SelectField id={id} placeholder="Choose" />
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
