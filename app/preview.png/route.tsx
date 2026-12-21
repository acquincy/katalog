import { shareCard } from "@/lib/server/share-card";

/** The link preview for Katalog itself (sign-in, sign-up). */
export function GET() {
  return shareCard({ title: "Your shop, one link away.", line: "Post it on Status, Instagram or TikTok." });
}
