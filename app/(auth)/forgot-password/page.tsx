import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Set a new password" };

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
