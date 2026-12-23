"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { isFeedbackStatus, MAX_REPLY } from "@/lib/feedback";
import { isAdmin } from "@/lib/server/admin-auth";
import { sendEmail } from "@/lib/server/email/send";
import { feedbackReplyMail } from "@/lib/server/email/templates";
import { answerFeedback } from "@/lib/server/feedback-store";
import { logError } from "@/lib/server/log";
import { getOrigin } from "@/lib/server/origin";
import type { ActionResult } from "@/lib/types";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Saves where it has got to and the reply; the seller is emailed when the reply is new. GATE: IDEA-WP-22-19 */
export async function answer(id: string, status: string, rawReply: string): Promise<ActionResult<{ emailed: boolean }>> {
  if (!(await isAdmin())) return { ok: false, error: "Sign in again" };
  const reply = typeof rawReply === "string" ? rawReply.trim() : "";
  if (typeof id !== "string" || !UUID.test(id) || !isFeedbackStatus(status)) return { ok: false, error: "Not found" };
  if (reply.length > MAX_REPLY) return { ok: false, error: `${MAX_REPLY} characters max` };
  try {
    const { found, notify } = await answerFeedback(id, status, reply);
    if (!found) return { ok: false, error: "Not found" };
    if (notify) {
      const origin = await getOrigin();
      after(async () => {
        try {
          await sendEmail(notify.email, feedbackReplyMail({ message: notify.message, reply, origin }));
        } catch (err) {
          console.error("feedback reply email failed", (err as Error).message);
        }
      });
    }
    revalidatePath("/", "layout");
    return { ok: true, emailed: notify !== null };
  } catch (err) {
    logError("feedback answer failed", err);
    return { ok: false, error: "Something went wrong" };
  }
}
