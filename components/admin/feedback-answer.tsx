"use client";

import { useId, useState, useTransition } from "react";
import { answer } from "@/app/admin/(panel)/feedback/actions";
import { toast } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FEEDBACK_STATUSES, MAX_REPLY, type FeedbackStatus } from "@/lib/feedback";
import { cn } from "@/lib/utils";

/** Where it has got to, and the reply. GATE: IDEA-WP-22-19 */
export function FeedbackAnswer({ id, status, reply, reachable }: { id: string; status: FeedbackStatus; reply: string; reachable: boolean }) {
  const field = useId();
  const [now, setNow] = useState(status);
  const [text, setText] = useState(reply);
  const [pending, start] = useTransition();
  const changed = now !== status || text.trim() !== reply;

  function save() {
    start(async () => {
      try {
        const result = await answer(id, now, text);
        if (!result.ok) return void toast.error(result.error);
        toast.success(result.emailed ? "Saved and emailed" : "Saved");
      } catch {
        toast.error("No connection");
      }
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3 border-t-[1.5px] border-ink/12 pt-4">
      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">Status</legend>
        {FEEDBACK_STATUSES.map((s) => (
          <label
            key={s.id}
            className={cn(
              "relative flex h-9 cursor-pointer items-center rounded-full px-3.5 text-[13px] font-semibold after:absolute after:inset-x-0 after:-inset-y-1 has-focus-visible:ring-2 has-focus-visible:ring-ring",
              now === s.id ? "bg-ink text-white" : "bg-secondary",
            )}
          >
            <input type="radio" name={`${field}-status`} checked={now === s.id} onChange={() => setNow(s.id)} className="sr-only" />
            {s.action}
          </label>
        ))}
      </fieldset>
      {reachable ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={field}>Reply</Label>
          <Textarea id={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_REPLY} placeholder="They get this by email" className="min-h-20" />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sent without signing in, so there’s no one to reply to.</p>
      )}
      <Button size="touch-sm" className="w-fit" disabled={pending || !changed} onClick={save}>
        Save
      </Button>
    </div>
  );
}
