/**
 * The shop name typed on the landing page, kept for this browser tab only, so
 * the setup steps can start with it already filled in. GATE: IDEA-WP-22-7
 */
const KEY = "katalog:shop-name";

export function saveShopNameDraft(name: string): void {
  try {
    sessionStorage.setItem(KEY, name);
  } catch {
    // private browsing with storage off: the name is simply typed again
  }
}

export function readShopNameDraft(): string {
  try {
    return (sessionStorage.getItem(KEY) ?? "").slice(0, 40);
  } catch {
    return "";
  }
}

export function clearShopNameDraft(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // nothing was kept
  }
}
