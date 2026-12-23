"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "@/components/notice";
import { createShop, suggestUsername } from "@/app/actions";
import { CatalogueCover, Wordmark } from "@/components/catalogue";
import { LogoPicker } from "@/components/seller/logo-picker";
import { ShopAvatar } from "@/components/shop-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { slugify } from "@/lib/catalog";
import { localPhone, normalisePhone } from "@/lib/phone";
import { samplePhotoPath } from "@/lib/sample-photos";
import { clearShopNameDraft, readShopNameDraft } from "@/lib/shop-name-draft";
import { usePickedPhoto } from "@/lib/use-picked-photo";
import { cn } from "@/lib/utils";

const noSubscription = () => () => {};

const STEPS = [
  { title: "Name your shop", hint: "Customers see this first." },
  { title: "Your WhatsApp number", hint: "Customers chat with you here." },
  { title: "Where are you based?", hint: "City or area. It shows on your shop." },
  { title: "Add a profile photo", hint: "Your logo or a photo of you." },
] as const;

const GOODS = ["shirt", "handbag", "heels", "fabric", "headwrap"] as const;

/** The shelf behind the shutter. Each answer rolls the shutter a quarter higher. */
function OpeningShelf({ opened }: { opened: number }) {
  return (
    <div aria-hidden className="relative mt-[18px] -mb-[22px] h-[92px] overflow-hidden rounded-b-[14.5px] border-t-[1.5px] border-ink bg-grape">
      <div className="absolute inset-x-0 bottom-0 h-3 border-t-[1.5px] border-ink bg-white" />
      <div className="absolute inset-x-3 bottom-[11px] flex items-end justify-around">
        {GOODS.map((key, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={key}
            src={samplePhotoPath(key, true)}
            alt=""
            className={cn("ink-line h-[62px] w-[50px] rounded-md border-[1.5px] border-ink object-cover", i % 2 ? "rotate-2" : "-rotate-2")}
          />
        ))}
      </div>
      <div
        className="slats absolute inset-0 border-b-[7px] border-ink transition-transform duration-700 ease-[cubic-bezier(0.3,1.25,0.5,1)] motion-reduce:transition-none"
        style={{ transform: `translateY(${opened * -25}%)` }}
      />
    </div>
  );
}

/**
 * Four small questions, one per screen, and the seller watches their shop take
 * shape above the keyboard while they answer: the name goes up on the front, and
 * the shutter rolls a little higher each time. GATE: IDEA-WP-22-5, IDEA-WP-22-8
 */
export function SetupWizard() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [step, setStep] = useState(0);
  // starts with the name typed on the landing page, if there was one (IDEA-WP-22-7)
  const draft = useSyncExternalStore(noSubscription, readShopNameDraft, () => "");
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? draft;
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const { file: logo, preview: logoPreview, pick: setLogo } = usePickedPhoto();

  const base = slugify(name);
  // Shows the link the shop will really get when another shop has the name already.
  const [free, setFree] = useState({ base: "", slug: "" });
  const slug = free.base === base ? free.slug : base;
  useEffect(() => {
    if (base.length < 2) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const found = await suggestUsername(base).catch(() => base);
      if (!stale) setFree({ base, slug: found });
    }, 350);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [base]);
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
    start(async () => {
      const result = await createShop(form);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      clearShopNameDraft();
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
        foot={<OpeningShelf opened={pending ? 4 : step} />}
        name={name.trim() || "Your shop name"}
        dim={name.trim() === ""}
        username={slug || "your-shop"}
        details={[location.trim(), e164 ? localPhone(e164) : ""].filter(Boolean).join(" · ")}
        avatar={<ShopAvatar shop={{ name: name.trim() || "Your shop" }} src={logoPreview} />}
      />

      <form onSubmit={next} className="mt-6 flex flex-1 flex-col">
        <div key={step} className="origin-top animate-flap">
          <h1 className="text-[1.375rem] leading-tight font-extrabold tracking-[-0.04em]">{STEPS[step].title}</h1>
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
              <LogoPicker shop={{ name: name.trim() }} preview={logoPreview} onChange={(file) => setLogo(file)} />
            )}
          </div>
        </div>

        <div className="mt-auto flex gap-2 pt-6">
          {step > 0 && (
            <Button
              type="button"
              variant="outline"
              size="icon-touch"
              onClick={() => setStep(step - 1)}
              disabled={pending}
              aria-label="Back"
            >
              <ChevronLeft className="size-5 -translate-x-px" strokeWidth={2.4} />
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
