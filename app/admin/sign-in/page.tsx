import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminSignInForm } from "@/components/admin/sign-in-form";
import { Wordmark } from "@/components/catalogue";
import { Skeleton } from "@/components/ui/skeleton";
import { isAdmin, isAdminSetUp } from "@/lib/server/admin-auth";

export const metadata: Metadata = { title: "Sign in" };

export default function AdminSignInPage() {
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-sm flex-col justify-center px-5 py-10">
      <Wordmark className="mb-6" />
      <div className="sticker rounded-xl bg-card p-5 md:p-6">
        <h1 className="mb-5 text-xl font-extrabold tracking-[-0.03em]">Admin</h1>
        <Suspense fallback={<Skeleton className="h-36 rounded-lg" />}>
          <SignIn />
        </Suspense>
      </div>
    </main>
  );
}

async function SignIn() {
  if (await isAdmin()) redirect("/admin");
  if (isAdminSetUp()) return <AdminSignInForm />;
  return (
    <div className="text-[15px] leading-relaxed">
      <p>No admin password yet. In the project folder, run:</p>
      <code className="mt-3 block rounded-lg bg-muted px-3.5 py-3 font-mono text-sm">pnpm admin:password</code>
    </div>
  );
}
