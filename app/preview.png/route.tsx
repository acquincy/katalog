import { logoCard } from "@/lib/server/share-card";

/** The link preview for Katalog itself (landing page, sign-in, sign-up). */
export function GET() {
  return logoCard();
}
