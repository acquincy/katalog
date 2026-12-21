"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select } from "@base-ui/react/select";
import { ChevronDown, ChevronLeft, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { deleteProduct, saveProduct } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { MoneyInput } from "@/components/money-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { countWords, isSoldOut, MAX_DESCRIPTION_WORDS, mediaPath } from "@/lib/catalog";
import { cleanOptions, findCategory, MAX_OPTION_LENGTH, MAX_OPTIONS, orderOptions, PRODUCT_CATEGORIES } from "@/lib/categories";
import { koboToInput } from "@/lib/money";
import { shrinkImage } from "@/lib/shrink-image";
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
export function ProductForm({ product }: { product?: Product }) {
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
    if (options.length >= MAX_OPTIONS) return void toast.info(`${MAX_OPTIONS} sizes max`);
    setOptions((current) => [...current, option]);
  }

  function addOwn() {
    const [value] = cleanOptions([own]);
    if (!value) return;
    if (!picked(value)) {
      if (options.length >= MAX_OPTIONS) return void toast.info(`${MAX_OPTIONS} sizes max`);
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
      // A new one goes straight to sharing.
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
    <form onSubmit={submit} className="mx-auto flex w-full max-w-xl flex-col items-start gap-4">
      <div className="sticker flex w-[calc(100%-3px)] flex-col gap-[18px] rounded-xl bg-card p-3.5 sm:p-5">
        {/* ---------- photos: back on the left, "Add photos" on the right; the added ones in a strip below ---------- */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              aria-label="Back"
              className="group/chip -m-[5px] grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="ink-line grid size-[34px] place-items-center rounded-full bg-card text-ink transition-transform group-active/chip:scale-90">
                <ChevronLeft className="size-5 -translate-x-px" strokeWidth={2.4} />
              </span>
            </Link>
            <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
            <button
              type="button"
              disabled={full}
              onClick={() => fileInput.current?.click()}
              className="ink-line relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-lavender pr-3.5 pl-2.5 text-sm font-semibold text-ink outline-none transition-transform after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-95 disabled:bg-card disabled:text-muted-foreground disabled:active:scale-100"
            >
              {!full && <Plus aria-hidden className="size-[18px]" strokeWidth={2.4} />}
              {full ? `${MAX_PHOTOS} photos` : "Add photos"}
            </button>
          </div>
          {photos.length > 0 && (
            <ul className="no-scrollbar -mx-3.5 flex gap-2.5 overflow-x-auto px-3.5 sm:-mx-5 sm:px-5">
              {photos.map((photo, index) => (
                <li key={photo.kind === "saved" ? photo.name : photo.key} className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl(photo)}
                    alt={`Photo ${index + 1}`}
                    className="aspect-3/4 w-[84px] rounded-lg bg-grape object-cover"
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
                {preset?.measure ?? "Sizes"}
              </span>
              {!adding && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="relative text-[13px] font-semibold text-primary underline underline-offset-4 outline-none after:absolute after:-inset-x-2 after:-inset-y-3.5 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Add your own
                </button>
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
                        on ? "bg-ink text-white" : "ink-line bg-card text-ink",
                      )}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            ) : (
              !adding && <p className="text-sm text-muted-foreground">One size.</p>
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
                  aria-label="Your own size"
                  placeholder="UK 12"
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
      <div className="fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-ink bg-background px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5">
        <Button type="submit" size="touch" className="mx-auto flex w-full max-w-xl" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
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
    <Select.Root value={value || null} onValueChange={(next) => onChange(typeof next === "string" ? next : "")}>
      <Select.Trigger
        id={id}
        className="group/select flex h-12 w-full items-center justify-between gap-3 rounded-lg border-[1.5px] border-input bg-card px-3.5 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-[0.5px] focus-visible:ring-ring data-popup-open:border-ring data-popup-open:ring-[0.5px] data-popup-open:ring-ring"
      >
        <Select.Value placeholder="Choose" className="min-w-0 truncate data-placeholder:text-muted-foreground" />
        <Select.Icon className="shrink-0 text-ink transition-transform group-data-popup-open/select:rotate-180">
          <ChevronDown className="size-5" strokeWidth={2.2} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner side="bottom" align="start" sideOffset={6} alignItemWithTrigger={false} className="z-50 outline-none">
          <Select.Popup className="sticker max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-xl bg-popover p-1.5 text-popover-foreground outline-none transition-[transform,scale,opacity] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Select.List>
              {options.map((option) => (
                <Select.Item
                  key={option}
                  value={option}
                  className="flex h-11 cursor-default items-center rounded-lg px-3 text-[15px] font-medium outline-none select-none data-highlighted:bg-secondary data-selected:font-bold"
                >
                  <Select.ItemText>{option}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}
