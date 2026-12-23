"use client";

import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { adminSignIn } from "@/app/admin/actions";
import { toast } from "@/components/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AdminSignInForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return void toast.error("Enter the password");
    start(async () => {
      try {
        const result = await adminSignIn(password);
        setPassword("");
        if (result.ok) router.replace("/admin");
        else toast.error(result.error);
      } catch {
        toast.error("No connection");
      }
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5">
      <Label htmlFor="admin-password">Password</Label>
      <Input
        id="admin-password"
        type="password"
        autoComplete="current-password"
        autoFocus
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Button type="submit" size="touch" disabled={pending} aria-busy={pending} className="mt-4 mb-[3px] w-full">
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
