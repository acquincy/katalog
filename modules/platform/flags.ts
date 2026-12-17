/**
 * Feature flags - KATALOG.md §13.6 rule 11.
 *
 * Resolution: per-shop override (shops.feature_flags) -> global default (FEATURE_FLAGS_DEFAULTS) -> off.
 * Kill switches are global only (no per-shop override) and need no deploy.
 * Flags are read once per job and logged with the job.
 */

export const KILL_SWITCHES = ['pause_outbound_marketing', 'pause_new_seller_onboarding', 'pause_llm', 'force_template_only'] as const;
export type KillSwitch = (typeof KILL_SWITCHES)[number];

/** Known per-shop flags (examples from §13.6 rule 11). Others may be added by their owning WP. */
export const SHOP_FLAGS = ['checkout_flow_v2', 'llm_caption_fallback', 'monnify_rail', 'multi_product_message', 'customer_pays_fees'] as const;

export type FlagMap = Readonly<Record<string, boolean>>;

export function isFlagOn(flag: string, shopOverrides: FlagMap | null | undefined, globalDefaults: FlagMap): boolean {
  if ((KILL_SWITCHES as readonly string[]).includes(flag)) return globalDefaults[flag] === true;
  const shopValue = shopOverrides?.[flag];
  if (typeof shopValue === 'boolean') return shopValue;
  return globalDefaults[flag] === true;
}

/** Snapshot of all known flags for one job (log it with the job). */
export function resolveFlags(shopOverrides: FlagMap | null | undefined, globalDefaults: FlagMap): Record<string, boolean> {
  const names = new Set<string>([...KILL_SWITCHES, ...SHOP_FLAGS, ...Object.keys(globalDefaults), ...Object.keys(shopOverrides ?? {})]);
  const out: Record<string, boolean> = {};
  for (const n of names) out[n] = isFlagOn(n, shopOverrides, globalDefaults);
  return out;
}
