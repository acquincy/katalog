import { handleSchedule } from "@vercel/schedules";
import { keepPhotosAwake } from "@/lib/server/keep-awake";
import { logError } from "@/lib/server/log";

/** Vercel's scheduler runs this (vercel.json). A failed run shows as failed under Schedules there. */
export const POST = handleSchedule(async () => {
  try {
    await keepPhotosAwake();
  } catch (err) {
    logError("the photo project was not kept awake", err);
    throw err;
  }
});
