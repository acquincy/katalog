"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { cleanPage, isFeedbackKind, MAX_FEEDBACK } from "@/lib/feedback";
import { sendEmail } from "@/lib/server/email/send";
import { newFeedbackMail } from "@/lib/server/email/templates";
import { addFeedback } from "@/lib/server/feedback-store";
import { logError } from "@/lib/server/log";
import { getOrigin } from "@/lib/server/origin";
import { clientIp } from "@/lib/server/request";
import { currentSeller } from "@/lib/server/seller-session";
import type { ActionResult } from "@/lib/types";

/**
 * Anyone can send feedback. A signed-in seller's is kept with their account, so the answer
 * reaches them; anyone else's is kept without a name or address, because customers give
 * Katalog no details. GATE: IDEA-WP-22-2, IDEA-WP-22-19
 */
export async function sendFeedback(input: { kind: string; message: string; page: string }): Promise<ActionResult> {
  const message = typeof input?.message === "string" ? input.message.trim() : "";
  if (!isFeedbackKind(input?.kind)) return { ok: false, error: "Pick what it is" };
  if (message.length < 3) return { ok: false, error: "Write a few words" };
  if (message.length > MAX_FEEDBACK) return { ok: false, error: `${MAX_FEEDBACK} characters max` };
  const kind = input.kind;
  const page = cleanPage(input.page);
  try {
    const seller = await currentSeller();
    const saved = await addFeedback({ sellerId: seller?.id ?? null, kind, message, page }, await clientIp());
    if (!saved) return { ok: false, error: "That’s a lot for today. Try tomorrow" };

    // It is saved already: an email that fails must not tell the sender it was lost.
    const to = process.env.KATALOG_FEEDBACK_TO?.trim();
    const origin = await getOrigin();
    if (to) {
      after(async () => {
        try {
          const mail = newFeedbackMail({ kind, message, page, from: seller ? "a seller" : "a visitor", origin });
          await sendEmail(to, mail, { replyTo: seller?.email });
        } catch (err) {
          console.error("feedback email failed", (err as Error).message);
        }
      });
    }
    revalidatePath("/feedback");
    return { ok: true };
  } catch (err) {
    logError("feedback failed", err);
    return { ok: false, error: "Something went wrong" };
  }
}
