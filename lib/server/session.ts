import { redirect } from "next/navigation";
import { currentWorkspace, getShopData, type ShopData } from "./store";

export { SESSION_COOKIE } from "./store";

/** GATE: IDEA-WP-22-3 - only decides which screen to show; it is not access control. */
export async function isSignedIn(): Promise<boolean> {
  return (await currentWorkspace()) !== null;
}

/** Seller screens call this first: signed out means sign in, no shop yet means setup. */
export async function requireShopData(): Promise<ShopData> {
  if (!(await isSignedIn())) redirect("/sign-in");
  const data = await getShopData();
  if (!data) redirect("/welcome");
  return data;
}
