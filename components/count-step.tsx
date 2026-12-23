"use client";

import { useEffect } from "react";
import { count, type Step } from "@/lib/count";

/** Counts that this page was opened. Shows nothing. GATE: IDEA-WP-22-20 */
export function CountStep({ slug = "", step }: { slug?: string; step: Step }) {
  useEffect(() => count(slug, step), [slug, step]);
  return null;
}

/** A link that leaves for the seller: their WhatsApp chat or a call. */
export function ReachLink({ slug, ...props }: React.ComponentProps<"a"> & { slug: string }) {
  return <a {...props} onClick={() => count(slug, "reached")} />;
}
