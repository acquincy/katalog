import type { Metadata } from "next";
import { Suspense } from "react";
import { CARD_GRID, ItemCard } from "@/components/admin/item-card";
import { Empty, PanelSkeleton, Title } from "@/components/admin/parts";
import { toCard } from "@/lib/admin-view";
import { getReviewQueue } from "@/lib/server/admin";

export const metadata: Metadata = { title: "Review" };

export default function ReviewPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Review />
    </Suspense>
  );
}

async function Review() {
  const queue = await getReviewQueue();
  return (
    <>
      <Title count={queue.length}>Review</Title>
      {queue.length === 0 ? (
        <Empty>Nothing to review</Empty>
      ) : (
        <div className={CARD_GRID}>
          {queue.map((item) => (
            <ItemCard key={`${item.id}-${item.fingerprint}`} card={toCard(item)} />
          ))}
        </div>
      )}
    </>
  );
}
