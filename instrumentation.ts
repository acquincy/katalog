import type { Instrumentation } from "next";

/** A page or action that broke for someone, counted for the owner's dashboard. GATE: IDEA-WP-22-20 */
export const onRequestError: Instrumentation.onRequestError = async () => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { tryCount } = await import("./lib/server/counts");
  await tryCount("error");
};
