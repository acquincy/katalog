/** Feedback: what people tell Katalog, and where each one has got to. GATE: IDEA-WP-22-19 */
export const FEEDBACK_KINDS = [
  { id: "idea", label: "Idea" },
  { id: "problem", label: "Problem" },
  { id: "other", label: "Something else" },
] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number]["id"];

/** `label` is what the person who sent it sees; `action` is what the admin picks. */
export const FEEDBACK_STATUSES = [
  { id: "new", label: "Sent", action: "New" },
  { id: "looking", label: "Looking into it", action: "Looking into it" },
  { id: "done", label: "Done", action: "Done" },
  { id: "closed", label: "Closed", action: "Closed" },
] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number]["id"];

export const MAX_FEEDBACK = 1000;
export const MAX_REPLY = 1000;

export type Feedback = {
  id: string;
  kind: FeedbackKind;
  message: string;
  page: string;
  status: FeedbackStatus;
  reply: string;
  replied_at: string | null;
  created_at: string;
};

/** As the admin sees it: with who sent it. */
export type AdminFeedback = Feedback & {
  email: string | null;
  shop: { name: string; slug: string } | null;
};

export const isFeedbackKind = (v: unknown): v is FeedbackKind => FEEDBACK_KINDS.some((k) => k.id === v);
export const isFeedbackStatus = (v: unknown): v is FeedbackStatus => FEEDBACK_STATUSES.some((s) => s.id === v);

/** The page someone came from: a plain path on this site, without anything after "?" (a cart is in there). */
export function cleanPage(value: unknown): string {
  const page = typeof value === "string" ? value.split(/[?#]/)[0] : "";
  return /^\/[\w\-./]{0,120}$/.test(page) && !page.startsWith("//") ? page : "";
}
