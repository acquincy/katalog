"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "@/components/notice";
import { createShop } from "@/app/actions";
import { CatalogueCover, Wordmark } from "@/components/catalogue";
import { LogoPicker } from "@/components/seller/logo-picker";
import { ShopAvatar } from "@/components/shop-avatar";
import { Sticker } from "@/components/sticker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { freeSlug, slugify } from "@/lib/catalog";
import { localPhone, normalisePhone } from "@/lib/phone";
import { usePickedPhoto } from "@/lib/use-picked-photo";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Name your shop", hint: "Customers see this first." },
  { title: "Your WhatsApp number", hint: "Customers chat with you here." },
  { title: "Where are you based?", hint: "City or area. It shows on your shop." },
  { title: "Add a profile photo", hint: "Your logo or a photo of you." },
] as const;

/**
 * Four small questions, one per screen, and the seller watches their shop
 * card take shape above the keyboard while they answer. GATE: IDEA-WP-22-5 (Sticker look)
 */
export function SetupWizard({ takenSlugs = [] }: { takenSlugs?: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const { file: logo, preview: logoPreview, pick: setLogo } = usePickedPhoto();
  const [samples, setSamples] = useState(true);

  const base = slugify(name);
  // Shows the link the shop will really get when another shop has the name already.
  const slug = base && freeSlug(base, takenSlugs);
  const e164 = normalisePhone(phone);
  const last = step === STEPS.length - 1;

  function next(e: React.FormEvent) {
    e.preventDefault();
    if (step === 0 && (name.trim().length < 2 || !slug)) {
      toast.error("Add your shop name");
      return;
    }
    if (step === 1 && !e164) {
      toast.error("Check the WhatsApp number");
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    const form = new FormData();
    form.set("name", name);
    form.set("phone", phone);
    form.set("location", location.trim());
    if (logo) form.set("logo", logo);
    if (samples) form.set("samples", "on");
    start(async () => {
      const result = await createShop(form);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.replace("/");
    });
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between">
        <Wordmark />
        <span className="text-[11px] font-bold tracking-[0.1em] text-muted-foreground uppercase">
          {step + 1} of {STEPS.length}
        </span>
      </header>

      <div className="mt-4 flex gap-1.5" aria-hidden>
        {STEPS.map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              i <= step ? "bg-primary shadow-[inset_0_0_0_1.5px_var(--ink)]" : "bg-card shadow-[inset_0_0_0_1.5px_var(--ink)]",
            )}
          />
        ))}
      </div>

      <CatalogueCover
        className="mt-5"
        name={name.trim() || "Your shop name"}
        dim={name.trim() === ""}
        heading="p"
        avatar={
          (step === 3 || logo) && (
            <ShopAvatar
              shop={{ name: name.trim() }}
              src={logoPreview}
              className="size-[50px] text-base"
            />
          )
        }
      >
        <Sticker className="max-w-full">
          <span className="truncate">@{slug || "your-shop"}</span>
        </Sticker>
        {(e164 || location.trim()) && (
          <p className="mt-2 text-xs font-semibold break-words text-white/90">
            {[location.trim(), e164 ? localPhone(e164) : ""].filter(Boolean).join(" · ")}
          </p>
        )}
      </CatalogueCover>

      <form onSubmit={next} className="mt-6 flex flex-1 flex-col">
        <h1 className="text-xl leading-tight font-extrabold tracking-[-0.03em]">{STEPS[step].title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{STEPS[step].hint}</p>

        <div className="mt-4">
          {step === 0 && (
            <Input
              key="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Amaka Styles"
              aria-label="Shop name"
              maxLength={40}
              autoFocus
              autoComplete="organization"
              enterKeyHint="next"
              className="font-semibold"
            />
          )}
          {step === 1 && (
            <Input
              key="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0803 000 0001"
              aria-label="WhatsApp number"
              type="tel"
              inputMode="tel"
              autoFocus
              autoComplete="tel"
              enterKeyHint="next"
              className="font-semibold"
            />
          )}
          {step === 2 && (
            <Input
              key="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lekki, Lagos"
              aria-label="Location"
              maxLength={60}
              autoFocus
              autoComplete="address-level2"
              enterKeyHint="next"
              className="font-semibold"
            />
          )}
          {step === 3 && (
            <div className="flex flex-col gap-5">
              <LogoPicker shop={{ name: name.trim() }} preview={logoPreview} onChange={(file) => setLogo(file)} />
              <label className="sticker mr-[3px] flex items-center gap-3 rounded-xl bg-card p-4">
                <span className="flex-1">
                  <span className="block font-semibold">Add sample products</span>
                  <span className="block text-sm text-muted-foreground">Delete them any time.</span>
                </span>
                <Switch checked={samples} onCheckedChange={setSamples} aria-label="Add sample products" />
              </label>
            </div>
          )}
        </div>

        <div className="mt-auto flex gap-2 pt-6">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              size="touch"
              onClick={() => setStep(step - 1)}
              disabled={pending}
              aria-label="Back"
              className="px-4"
            >
              <ArrowLeft />
            </Button>
          )}
          <Button type="submit" size="touch" className="flex-1" disabled={pending}>
            {pending ? "Opening…" : last ? (logo ? "Open my shop" : "Skip and open my shop") : step === 2 && !location.trim() ? "Skip" : "Next"}
          </Button>
        </div>
      </form>
    </div>
  );
}
