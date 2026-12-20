import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SetupWizard } from "@/components/seller/setup-wizard";
import { Skeleton } from "@/components/ui/skeleton";
import { getOrigin } from "@/lib/server/origin";
import { isSignedIn } from "@/lib/server/session";
import { getShop, slugsInUse, workspaceForWrite } from "@/lib/server/store";

export const metadata: Metadata = { title: "Open your shop" };

export default function WelcomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-1 flex-col px-5 pt-6 pb-safe">
      <Suspense
        fallback={
          <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading">
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-40 rounded-2xl" />
            <Skeleton className="h-9 w-3/4" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        }
      >
        <Welcome />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  if (!(await isSignedIn())) redirect("/sign-up");
  if (await getShop()) redirect("/");
  const [origin, taken] = await Promise.all([getOrigin(), workspaceForWrite().then(slugsInUse)]);
  return <SetupWizard host={origin.replace(/^https?:\/\//, "")} takenSlugs={taken} />;
}
