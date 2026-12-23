"use client";

import { useState, useTransition } from "react";
import { approve, restore, takeDown, type Target } from "@/app/admin/actions";
import { toast } from "@/components/notice";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/types";
import { cn } from "@/lib/utils";

const REASONS = [
  "Not allowed on Katalog",
  "Looks fake or copied",
  "Looks stolen",
  "Misleading price or picture",
  "Pretending to be someone else",
];

/** Looks fine, Take down and Put back, for one shop or product. */
export function Decide({
  target,
  name,
  takenDown,
  waiting,
}: {
  target: Target;
  name: string;
  takenDown: boolean;
  /** it is in the review list, so it can be marked fine */
  waiting: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [own, setOwn] = useState("");
  const [pending, start] = useTransition();

  function run(action: () => Promise<ActionResult>, done: string) {
    start(async () => {
      try {
        const result = await action();
        if (result.ok) toast.success(done);
        else toast.error(result.error);
      } catch {
        toast.error("No connection");
      }
    });
  }

  if (takenDown) {
    return (
      <Button variant="silver" size="touch-sm" disabled={pending} onClick={() => run(() => restore(target), "Back on the site")}>
        Put back
      </Button>
    );
  }

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        {waiting && (
          <Button size="touch-sm" disabled={pending} onClick={() => run(() => approve(target), "Marked fine")}>
            Looks fine
          </Button>
        )}
        <Button variant="destructive" size="touch-sm" disabled={pending} onClick={() => setAsking(true)}>
          Take down
        </Button>
      </div>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent className="max-w-96">
          <AlertDialogHeader>
            <AlertDialogTitle>Take down {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {target.kind === "shop" ? "The whole shop goes off the site. " : "Customers stop seeing it. "}
              The seller sees your reason.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <fieldset className="flex flex-col gap-1">
            <legend className="sr-only">Reason</legend>
            {REASONS.map((r) => (
              <label
                key={r}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[15px] has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  !own.trim() && reason === r ? "bg-secondary font-semibold" : "hover:bg-muted",
                )}
              >
                <input
                  type="radio"
                  name={`reason-${target.id}`}
                  checked={!own.trim() && reason === r}
                  onChange={() => {
                    setReason(r);
                    setOwn("");
                  }}
                  className="size-4 accent-primary outline-none"
                />
                {r}
              </label>
            ))}
            <Input
              aria-label="Your own reason"
              placeholder="Or write a reason"
              maxLength={200}
              value={own}
              onChange={(e) => setOwn(e.target.value)}
              className="mt-1.5 h-11"
            />
          </fieldset>
          <AlertDialogFooter>
            <AlertDialogCancel size="touch-sm">Cancel</AlertDialogCancel>
            <Button
              size="touch-sm"
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                setAsking(false);
                run(() => takeDown(target, own.trim() || reason), "Taken down");
              }}
            >
              Take down
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
