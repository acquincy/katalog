import { redirect } from "next/navigation";
import { currentSeller } from "./seller-session";
import { getShopData, type ShopData } from "./store";

export async function isSignedIn(): Promise<boolean> {
  return (await currentSeller()) !== null;
}

/** Seller screens call this first: signed out means sign in, no shop yet means setup. */
export async function requireShopData(): Promise<ShopData> {
  if (!(await isSignedIn())) redirect("/sign-in");
  const data = await getShopData();
  if (!data) redirect("/welcome");
  return data;
}
