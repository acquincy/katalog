"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createShop } from "@/app/actions";
import { CatalogueCover, Wordmark } from "@/components/catalogue";
import { LogoPicker } from "@/components/seller/logo-picker";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { freeSlug, slugify } from "@/lib/catalog";
import { formatPhone, normalisePhone } from "@/lib/phone";
import { usePickedPhoto } from "@/lib/use-picked-photo";
import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Name your shop", hint: "Customers see this first." },
  { title: "Your WhatsApp number", hint: "Customers chat with you here." },
  { title: "Add a profile photo", hint: "Your logo or a photo of you." },
] as const;

/**
 * Three small questions, one per screen, and the seller watches their shop's
 * cover take shape above the keyboard while they answer.
 */
export function SetupWizard({ host, takenSlugs = [] }: { host: string; takenSlugs?: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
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
      toast.error("Type your shop name.");
      return;
    }
    if (step === 1 && !e164) {
      toast.error("Enter a number like 0803 000 0001.");
      return;
    }
    if (!last) {
      setStep(step + 1);
      return;
    }
    const form = new FormData();
    form.set("name", name);
    form.set("phone", phone);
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
        <span className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          {step + 1} of {STEPS.length}
        </span>
      </header>

      <div className="mt-4 flex gap-1.5" aria-hidden>
        {STEPS.map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              i <= step ? "bg-jacket" : "bg-border",
            )}
          />
        ))}
      </div>

      <CatalogueCover
        className="mt-5"
        meta={e164 ? formatPhone(e164) : undefined}
        name={name.trim() || "Your shop name"}
        dim={name.trim() === ""}
        heading="p"
        avatar={
          (step === 2 || logo) && (
            <ShopAvatar
              shop={{ name: name.trim() }}
              src={logoPreview}
              className="size-14 bg-jacket-foreground/15 text-lg ring-2 ring-jacket-foreground/30"
            />
          )
        }
      >
        <p className="font-mono text-xs break-all opacity-80">
          {host}/s/{slug || "your-shop"}
        </p>
      </CatalogueCover>

      <form onSubmit={next} className="mt-7 flex flex-col">
        <h1 className="text-[1.7rem] leading-tight font-bold">{STEPS[step].title}</h1>
        <p className="mt-1.5 text-muted-foreground">{STEPS[step].hint}</p>

        <div className="mt-5">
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
              className="h-14 text-lg"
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
              className="h-14 text-lg"
            />
          )}
          {step === 2 && (
            <div className="flex flex-col gap-5">
              <LogoPicker shop={{ name: name.trim() }} preview={logoPreview} onChange={(file) => setLogo(file)} />
              <label className="flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                <span className="flex-1">
                  <span className="block font-semibold">Add sample products</span>
                  <span className="block text-sm text-muted-foreground">Delete them any time.</span>
                </span>
                <Switch checked={samples} onCheckedChange={setSamples} />
              </label>
            </div>
          )}
        </div>

        <div className="mt-6 flex gap-2">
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
            {pending ? "Opening…" : last ? (logo ? "Open my shop" : "Skip and open my shop") : "Next"}
          </Button>
        </div>
      </form>
    </div>
  );
}
