import { shareCard } from "@/lib/server/share-card";

/** The link preview for Katalog itself (sign-in, sign-up). */
export function GET() {
  return shareCard({ title: "Your phone is now a shop.", line: "Stop sending pictures one by one. Send your shop." });
}
