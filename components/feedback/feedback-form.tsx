"use client";

import { Loader2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { sendFeedback } from "@/app/feedback/actions";
import { toast } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_KINDS, MAX_FEEDBACK, type FeedbackKind } from "@/lib/feedback";
import { cn } from "@/lib/utils";

/** `page` is where they came from, so a problem can be found. GATE: IDEA-WP-22-19 */
export function FeedbackForm({ page, signedIn }: { page: string; signedIn: boolean }) {
  const id = useId();
  const [kind, setKind] = useState<FeedbackKind>("idea");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (message.trim().length < 3) return void toast.error("Write a few words");
    start(async () => {
      try {
        const result = await sendFeedback({ kind, message, page });
        if (!result.ok) return void toast.error(result.error);
        setMessage("");
        toast.success("Sent. Thank you");
      } catch {
        toast.error("No connection");
      }
    });
  }

  return (
    <form onSubmit={submit} noValidate className="sticker flex flex-col gap-5 rounded-xl bg-card p-4 md:p-5">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">What is it?</legend>
        <div className="flex flex-wrap gap-2">
          {FEEDBACK_KINDS.map((k) => (
            <label
              key={k.id}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-full px-4 text-[15px] font-semibold shadow-[inset_0_0_0_1.5px_var(--ink)] has-focus-visible:ring-2 has-focus-visible:ring-ring has-focus-visible:ring-offset-2",
                kind === k.id ? "bg-ink text-white" : "bg-card hover:bg-secondary",
              )}
            >
              <input type="radio" name={`${id}-kind`} value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} className="sr-only" />
              {k.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={id}>Tell us</Label>
        <Textarea
          id={id}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={MAX_FEEDBACK}
          placeholder={kind === "problem" ? "What happened, and where?" : "What would make Katalog better?"}
          className="min-h-32"
        />
        {!signedIn && <p className="text-xs text-muted-foreground">We don’t ask who you are. Leave out names and numbers.</p>}
      </div>
      <Button type="submit" size="touch" disabled={pending} aria-busy={pending} className="w-full sm:w-fit sm:px-8">
        {pending && <Loader2 className="size-[18px] animate-spin" />}
        {pending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}
