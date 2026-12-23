"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Hang, Plaque, Signboard, SignName } from "@/components/signboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { slugify } from "@/lib/catalog";
import { saveShopNameDraft } from "@/lib/shop-name-draft";

/** Type a name and the lit signboard carries it at once. The name goes along to the setup steps. */
export function NameYourShop() {
  const router = useRouter();
  const id = useId();
  const [name, setName] = useState("");
  const typed = name.trim();

  function open(e: React.FormEvent) {
    e.preventDefault();
    if (typed) saveShopNameDraft(typed);
    router.push("/sign-up");
  }

  return (
    <section id="name" className="mx-auto grid w-full scroll-mt-[84px] max-w-6xl items-center gap-11 px-5 pt-4 pb-20 md:grid-cols-2 md:gap-16 md:px-8 md:pt-6 md:pb-28 lg:gap-24">
      <form onSubmit={open}>
        <h2 className="land-title">What’s your shop called?</h2>
        <Label htmlFor={id} className="mt-8">
          Shop name
        </Label>
        <div className="mt-2 flex flex-col gap-3 lg:flex-row lg:items-center">
          <Input
            id={id}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Amaka Styles"
            maxLength={40}
            autoComplete="off"
            enterKeyHint="go"
            className="font-semibold text-ink lg:flex-1"
          />
          <Button type="submit" size="touch" variant="lavender">
            Open this shop
          </Button>
        </div>
      </form>

      <Signboard
        lit
        className="mx-auto max-w-[350px] md:max-w-[496px]"
        hang={
          <Hang>
            <Plaque>@{slugify(name) || "your-shop"}</Plaque>
          </Hang>
        }
      >
        <SignName dim={!typed}>{typed || "Your shop name"}</SignName>
      </Signboard>
    </section>
  );
}
