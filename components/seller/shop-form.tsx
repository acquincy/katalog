"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { updateShop } from "@/app/actions";
import { CatalogueCover } from "@/components/catalogue";
import { LogoPicker } from "@/components/seller/logo-picker";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { slugify } from "@/lib/catalog";
import type { Shop } from "@/lib/types";
import { usePickedPhoto } from "@/lib/use-picked-photo";

/** Shop settings: the cover customers see, edited in place. */
export function ShopForm({ shop, host }: { shop: Shop; host: string }) {
  const [pending, start] = useTransition();
  const [name, setName] = useState(shop.name);
  const [phone, setPhone] = useState(
    shop.phone.startsWith("234") ? `0${shop.phone.slice(3)}` : `+${shop.phone}`,
  );
  const [slug, setSlug] = useState(shop.slug);
  const [tagline, setTagline] = useState(shop.tagline);
  const { file: logo, preview: logoPreview, pick: setLogo } = usePickedPhoto();
  const [removeLogo, setRemoveLogo] = useState(false);

  const link = slugify(slug);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const form = new FormData();
    form.set("name", name);
    form.set("phone", phone);
    form.set("slug", slug);
    form.set("tagline", tagline);
    if (logo) form.set("logo", logo);
    if (removeLogo) form.set("remove_logo", "on");
    start(async () => {
      const result = await updateShop(form);
      if (!result.ok) return void toast.error(result.error);
      toast.success("Saved");
      setLogo(null);
      setRemoveLogo(false);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
      {/* Live preview: on a phone it leads, on a wide screen it sits beside the fields. */}
      <div className="flex flex-col gap-3 lg:sticky lg:top-22 lg:order-2">
        <CatalogueCover
          name={name.trim() || "Your shop name"}
          dim={name.trim() === ""}
          tagline={tagline.trim() || undefined}
          heading="p"
          avatar={
            <ShopAvatar
              shop={removeLogo ? { name } : { name, logo: shop.logo }}
              src={logoPreview}
              className="size-14 bg-jacket-foreground/15 text-lg ring-2 ring-jacket-foreground/30"
            />
          }
        >
          <p className="font-mono text-xs break-all opacity-80">
            {host}/s/{link || "your-shop"}
          </p>
        </CatalogueCover>
      </div>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium">Profile photo</span>
          <LogoPicker
            shop={{ name, logo: shop.logo }}
            preview={logoPreview}
            removed={removeLogo}
            onChange={(file, removed) => {
              setLogo(file);
              setRemoveLogo(removed);
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="shop-name">Shop name</Label>
          <Input
            id="shop-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
            autoComplete="organization"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="shop-tagline">
            What you sell <span className="font-normal text-muted-foreground">(one line)</span>
          </Label>
          <Textarea
            id="shop-tagline"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Ready-to-wear Ankara. Delivery anywhere in Lagos."
            maxLength={120}
            className="min-h-20"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="shop-phone">WhatsApp number</Label>
          <Input
            id="shop-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
          />
          <p className="text-xs text-muted-foreground">Customers tap one button to chat with you here.</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="shop-slug">Your link</Label>
          <Input
            id="shop-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
            maxLength={40}
            required
            autoCapitalize="none"
            autoCorrect="off"
            className="font-mono"
          />
          {link !== shop.slug && (
            <p className="text-xs font-medium text-stamp">
              Links you already shared will stop working if you change this.
            </p>
          )}
        </div>

        <Button type="submit" size="touch" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
