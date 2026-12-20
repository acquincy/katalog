"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    // Older Android browsers and plain-http pages have no clipboard API.
    const area = document.createElement("textarea");
    area.value = value;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function CopyButton({
  value,
  label = "Copy link",
  copied = "Link copied",
  ...props
}: {
  value: string;
  label?: string;
  copied?: string;
} & Omit<React.ComponentProps<typeof Button>, "value" | "onClick">) {
  const [done, setDone] = useState(false);
  return (
    <Button
      type="button"
      {...props}
      onClick={async () => {
        if (await copyText(value)) {
          setDone(true);
          toast.success(copied);
          window.setTimeout(() => setDone(false), 1800);
        } else {
          toast.error("Could not copy. Press and hold the link to copy it.");
        }
      }}
    >
      {done ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}
