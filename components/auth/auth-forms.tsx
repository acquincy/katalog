"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, LockKeyhole, Mail, MailCheck } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "@/components/notice";
import { checkSignUpEmail, finishSignUp, signIn } from "@/app/actions";
import { CodeInput } from "@/components/auth/code-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/*
 * GATE: IDEA-WP-22-3 - these screens show the flow only. The password never
 * leaves this component, no email goes out, and any six digits pass as the
 * code. The email is sent to the server only to pick which shop to open: a
 * new account gets an empty shop, so setup can be seen from the start.
 */

const EMAIL_KEY = "katalog:signup-email";
const RESEND_AFTER = 30;

const looksLikeEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value.trim());

function Kicker({ children }: { children: React.ReactNode }) {
  return <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{children}</p>;
}

/** Soft lavender fields that turn white with a violet ring while you type in them. */
const FIELD =
  "h-14 rounded-2xl border-transparent bg-secondary/70 ps-12! shadow-[inset_0_1px_2px_rgb(60_30_140/0.06)] transition-[background-color,box-shadow,border-color] hover:bg-secondary focus-visible:border-primary/50 focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-primary/12";

const FIELD_ICON =
  "pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary";

/** The main button of each screen: a spinner and a "…ing" label while it works. */
function SubmitButton({
  pending,
  disabled,
  pendingLabel,
  children,
}: {
  pending: boolean;
  disabled?: boolean;
  pendingLabel: string;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="submit"
      size="touch"
      disabled={pending || disabled}
      aria-busy={pending}
      className={cn(
        "relative mt-6 h-14 overflow-hidden rounded-2xl bg-linear-to-r from-[#7c5cf0] to-primary text-base shadow-[0_7px_20px_-8px_rgb(91_52_217/.29)]",
        pending && "disabled:opacity-100",
      )}
    >
      {pending && <span aria-hidden className="absolute inset-0 animate-pulse bg-white/10" />}
      <span className="relative inline-flex items-center gap-2">
        {pending && <Loader2 className="size-5 animate-spin" />}
        {pending ? pendingLabel : children}
      </span>
    </Button>
  );
}

function PreviewNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-8 rounded-2xl bg-secondary/50 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
      <span className="mr-1.5 font-bold tracking-wide text-primary uppercase">Preview</span>
      {children}
    </p>
  );
}

function PasswordField({
  value,
  onChange,
  autoComplete,
  hint,
}: {
  value: string;
  onChange: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  hint?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="font-semibold">
        Password
      </Label>
      <div className="group relative">
        <LockKeyhole className={FIELD_ICON} />
        <Input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          enterKeyHint="go"
          placeholder="••••••••"
          className={cn(FIELD, "pe-13!")}
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute top-1/2 right-1.5 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="font-semibold">
        Email
      </Label>
      <div className="group relative">
        <Mail className={FIELD_ICON} />
        <Input
        id={id}
        type="email"
        inputMode="email"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="you@example.com"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="next"
        autoFocus
        className={FIELD}
      />
      </div>
    </div>
  );
}

/* ---------- sign in ---------- */

export function SignInForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) return void toast.error("Enter your email");
    if (!password) return void toast.error("Enter your password");
    start(async () => {
      const result = await signIn(email);
      if (!result.ok) return void toast.error(result.error);
      router.replace("/");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <Kicker>Welcome back</Kicker>
      <h1 className="mt-1.5 text-[1.7rem] leading-tight font-extrabold tracking-tight lg:mt-2 lg:text-[2rem]">Sign in to your shop</h1>
      <p className="mt-1.5 hidden text-muted-foreground lg:block">Pick up your catalogue where you left it.</p>

      <div className="mt-5 flex flex-col gap-4 lg:mt-7">
        <EmailField value={email} onChange={setEmail} />
        <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
      </div>

      <SubmitButton pending={pending} pendingLabel="Signing in…">
        Sign in
      </SubmitButton>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to Katalog?{" "}
        <Link href="/sign-up" className="font-semibold text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>

      <PreviewNote>
        Passwords are not checked yet. An email you signed up with here opens its own shop; any other email opens
        the first shop on this computer.
      </PreviewNote>
    </form>
  );
}

/* ---------- sign up ---------- */

export function SignUpForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) return void toast.error("Enter your email");
    if (password.length < 8) return void toast.error("Password: 8+ characters");
    start(async () => {
      const result = await checkSignUpEmail(email);
      if (!result.ok) return void toast.error(result.error);
      sessionStorage.setItem(EMAIL_KEY, email.trim());
      router.push("/verify-email");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <Kicker>New account · 1 of 2</Kicker>
      <h1 className="mt-1.5 text-[1.7rem] leading-tight font-extrabold tracking-tight lg:mt-2 lg:text-[2rem]">Create your account</h1>
      <p className="mt-1.5 text-muted-foreground">Then name your shop and start adding products.</p>

      <div className="mt-5 flex flex-col gap-4 lg:mt-7">
        <EmailField value={email} onChange={setEmail} />
        <PasswordField
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
      </div>

      <SubmitButton pending={pending} pendingLabel="Creating account…">
        Create account
      </SubmitButton>

      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>

      <PreviewNote>
        Accounts live on this computer only, and passwords are not saved. A new account starts with an empty shop.
      </PreviewNote>
    </form>
  );
}

/* ---------- verify email ---------- */

const noSubscription = () => () => {};

export function VerifyEmailForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState("");
  const [left, setLeft] = useState(RESEND_AFTER);
  const email = useSyncExternalStore(
    noSubscription,
    () => sessionStorage.getItem(EMAIL_KEY),
    () => null,
  );

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (code.length < 6) return void toast.error("Enter the 6-digit code");
    if (!email) {
      toast.error("Create an account first");
      return void router.replace("/sign-up");
    }
    start(async () => {
      const result = await finishSignUp(email);
      if (!result.ok) return void toast.error(result.error);
      sessionStorage.removeItem(EMAIL_KEY);
      toast.success("Email verified");
      // A new account has no shop yet, so this opens the setup guide.
      router.replace("/welcome");
    });
  }

  function resend() {
    setCode("");
    setLeft(RESEND_AFTER);
    toast("New code sent", { description: "Preview: no email sent" });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <Kicker>New account · 2 of 2</Kicker>
      <span className="mt-4 grid size-14 place-items-center rounded-2xl bg-secondary text-primary">
        <MailCheck className="size-7" />
      </span>
      <h1 className="mt-4 text-[1.85rem] leading-tight font-extrabold tracking-tight">Check your email</h1>
      <p className="mt-1.5 text-muted-foreground">
        Enter the 6-digit code we sent to
        <span className="block truncate font-semibold text-foreground">{email ?? "your email address"}</span>
      </p>

      <div className="mt-6">
        <CodeInput value={code} onChange={setCode} disabled={pending} autoFocus />
      </div>

      <SubmitButton pending={pending} disabled={code.length < 6} pendingLabel="Verifying…">
        Verify email
      </SubmitButton>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        {left > 0 ? (
          <span className="text-muted-foreground tabular-nums">Send a new code in {left}s</span>
        ) : (
          <button
            type="button"
            onClick={resend}
            className="font-semibold text-primary underline-offset-4 outline-none hover:underline focus-visible:underline"
          >
            Send a new code
          </button>
        )}
        <Link href="/sign-up" className="font-semibold text-primary underline-offset-4 hover:underline">
          Use a different email
        </Link>
      </div>

      <PreviewNote>No email is sent yet. Any 6 digits will pass.</PreviewNote>
    </form>
  );
}
