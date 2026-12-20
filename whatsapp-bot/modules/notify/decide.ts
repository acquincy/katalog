/**
 * Session vs template decision - KATALOG.md §6.6 `decide()` (lines 1529-1542), §5.1 F6 (24h customer
 * service window), §5.3 R3 (inside an open window always send a session message), §13.6 rule 11
 * (kill switch `force_template_only`), §8.9 ("Window closed with a critical intent and no template" ->
 * deferred).
 *
 * Pure: no I/O. `now` is passed in (the sender's clock; the simulator moves it for time travel, §13.7.3).
 */

/** §6.6: "don't start a session send in the last 10 min of the window". */
export const WINDOW_SAFETY_MS = 10 * 60_000;
/** F6: a window opens / resets on every inbound user message. */
export const SERVICE_WINDOW_MS = 24 * 3_600_000;

export type Delivery = { mode: 'session' } | { mode: 'template'; templateName: string } | { mode: 'defer' } | { mode: 'drop' };

export interface DecideInput {
  /** The request carries a session payload (anything but kind 'template'). */
  hasSessionPayload: boolean;
  /** Name of a template that can be sent instead (caller supplied the parameters), if any. */
  templateName: string | null;
  critical: boolean;
  /** conversations.window_expires_at (or last_inbound_at + 24h); null = no window. */
  windowExpiresAt: Date | null;
  /** Global kill switch `force_template_only` (§13.6 rule 11). */
  forceTemplateOnly?: boolean;
}

export function isWindowOpen(windowExpiresAt: Date | null, now: Date): boolean {
  return windowExpiresAt !== null && windowExpiresAt.getTime() - WINDOW_SAFETY_MS > now.getTime();
}

export function decide(input: DecideInput, now: Date): Delivery {
  const open = isWindowOpen(input.windowExpiresAt, now);
  if (open && input.hasSessionPayload && !input.forceTemplateOnly) return { mode: 'session' };
  if (input.templateName) return { mode: 'template', templateName: input.templateName };
  if (input.critical) return { mode: 'defer' }; // hold until the user next messages us
  return { mode: 'drop' }; // e.g. "tip of the day": never worth a template
}

/** Window from a conversations row: `window_expires_at`, else `last_inbound_at + 24h`, else none. */
export function windowFromConversation(row: { window_expires_at: Date | null; last_inbound_at: Date | null } | undefined): Date | null {
  if (!row) return null;
  if (row.window_expires_at) return row.window_expires_at;
  if (row.last_inbound_at) return new Date(row.last_inbound_at.getTime() + SERVICE_WINDOW_MS);
  return null;
}
