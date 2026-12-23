"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Mail } from "lucide-react";
import { useEffect, useId, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "@/components/notice";
import { finishPasswordReset, resendCode, signIn, signUp, startPasswordReset, verifySignUp } from "@/app/actions";
import { CodeInput } from "@/components/auth/code-input";
import { useHumanCheck } from "@/components/auth/human-check";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOpenShop } from "@/lib/shop-key";
import { cn } from "@/lib/utils";

/*
 * Sign in, sign up, the emailed code and a forgotten password. The checks are on the server
 * (lib/server/accounts.ts); what is checked here only saves a round trip.
 * GATE: IDEA-WP-22-3, IDEA-WP-22-5, IDEA-WP-22-19
 */

/** Only to show it on the next screen; the server knows whose code it is by a cookie. */
const EMAIL_KEY = "katalog:signup-email";
const RESEND_AFTER = 30;
const RESET_CODE_LENGTH = 8; // the same as lib/server/accounts.ts
const NOT_CHECKED = "Checking you’re a person. Try again in a moment";

const offline = () => ({ ok: false as const, error: "No connection" });

const looksLikeEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value.trim());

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
      className={cn("mt-6 w-full", pending && "disabled:opacity-100")}
    >
      {pending && <Loader2 className="size-[18px] animate-spin" />}
      {pending ? pendingLabel : children}
    </Button>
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
      <Label htmlFor={id}>
        Password
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          enterKeyHint="go"
          placeholder="••••••••"
          className="pe-13"
        />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="absolute top-1/2 right-0.5 grid size-11 -translate-y-1/2 place-items-center rounded-full text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <Label htmlFor={id}>
        Email
      </Label>
      <div className="relative">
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
  useOpenShop(pending);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) return void toast.error("Enter your email");
    if (!password) return void toast.error("Enter your password");
    start(async () => {
      const result = await signIn(email, password).catch(offline);
      if (!result.ok) return void toast.error(result.error);
      router.replace("/");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <h1 className="text-[2.125rem] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance lg:text-[2.375rem]">Sign in to your shop.</h1>

      <div className="mt-7 flex flex-col gap-5 lg:mt-8">
        <EmailField value={email} onChange={setEmail} />
        <PasswordField value={password} onChange={setPassword} autoComplete="current-password" />
      </div>
      <Link
        href="/forgot-password"
        className="mt-3 w-fit rounded-md py-1 text-sm font-semibold text-primary underline underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Forgot password?
      </Link>

      <SubmitButton pending={pending} pendingLabel="Signing in…">
        Sign in
      </SubmitButton>

      <p className="mt-7 text-base text-muted-foreground">
        New to Katalog?{" "}
        <Link href="/sign-up" className="font-semibold text-primary underline underline-offset-4">
          Create an account
        </Link>
      </p>

    </form>
  );
}

/* ---------- sign up ---------- */

export function SignUpForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const human = useHumanCheck("sign-up");
  useOpenShop(pending);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!looksLikeEmail(email)) return void toast.error("Enter your email");
    if (password.length < 8) return void toast.error("Password: 8+ characters");
    if (!human.ready) return void toast.error(NOT_CHECKED);
    start(async () => {
      const result = await signUp(email, password, human.token).catch(offline);
      human.again();
      if (!result.ok) return void toast.error(result.error);
      sessionStorage.setItem(EMAIL_KEY, email.trim());
      router.push("/verify-email");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <h1 className="text-[2.125rem] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance lg:text-[2.375rem]">Create your account.</h1>

      <div className="mt-7 flex flex-col gap-5 lg:mt-8">
        <EmailField value={email} onChange={setEmail} />
        <PasswordField
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint="At least 8 characters."
        />
      </div>
      {human.check}

      <SubmitButton pending={pending} pendingLabel="Creating account…">
        Create account
      </SubmitButton>

      <p className="mt-7 text-base text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold text-primary underline underline-offset-4">
          Sign in
        </Link>
      </p>

    </form>
  );
}

/* ---------- verify email ---------- */

const noSubscription = () => () => {};

/** "Send a new code", once enough seconds have passed. */
function SendAgain({ onSent }: { onSent: () => void }) {
  const [left, setLeft] = useState(RESEND_AFTER);
  const [sending, start] = useTransition();

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  function send() {
    start(async () => {
      const result = await resendCode().catch(offline);
      if (!result.ok) return void toast.error(result.error);
      onSent();
      setLeft(RESEND_AFTER);
      toast.success("New code sent");
    });
  }

  if (left > 0) return <span className="text-muted-foreground tabular-nums">Send a new code in {left}s</span>;
  return (
    <Button type="button" variant="outline" size="chip" disabled={sending} onClick={send}>
      Send a new code
    </Button>
  );
}

export function VerifyEmailForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [code, setCode] = useState("");
  useOpenShop(pending);
  const email = useSyncExternalStore(
    noSubscription,
    () => sessionStorage.getItem(EMAIL_KEY),
    () => null,
  );

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (code.length < 6) return void toast.error("Enter the 6-digit code");
    start(async () => {
      const result = await verifySignUp(code).catch(offline);
      if (!result.ok) {
        setCode("");
        return void toast.error(result.error);
      }
      sessionStorage.removeItem(EMAIL_KEY);
      toast.success("Email verified");
      // A new account has no shop yet, so this opens the setup guide.
      router.replace("/welcome");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <span className="coin grid size-12 animate-pop-in place-items-center rounded-full bg-lavender text-ink">
        <Mail className="size-5" strokeWidth={2.2} />
      </span>
      <h1 className="mt-4 text-[2.125rem] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance lg:text-[2.375rem]">Check your email.</h1>
      <p className="mt-3 text-base text-muted-foreground">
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
        <SendAgain onSent={() => setCode("")} />
        <Link href="/sign-up" className="font-semibold text-primary underline underline-offset-4">
          Use a different email
        </Link>
      </div>
    </form>
  );
}

/* ---------- forgotten password ---------- */

/** Email first, then the code with the new password. */
export function ForgotPasswordForm() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const human = useHumanCheck("reset-password");
  useOpenShop(pending);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sent) {
      if (!looksLikeEmail(email)) return void toast.error("Enter your email");
      if (!human.ready) return void toast.error(NOT_CHECKED);
      return start(async () => {
        const result = await startPasswordReset(email, human.token).catch(offline);
        human.again();
        if (!result.ok) return void toast.error(result.error);
        setSent(true);
      });
    }
    if (code.length < RESET_CODE_LENGTH) return void toast.error("Enter the code from the email");
    if (password.length < 8) return void toast.error("Password: 8+ characters");
    start(async () => {
      const result = await finishPasswordReset(code, password).catch(offline);
      if (!result.ok) return void toast.error(result.error);
      toast.success("Password changed");
      router.replace("/");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col">
      <h1 className="text-[2.125rem] leading-[1.06] font-extrabold tracking-[-0.045em] text-balance lg:text-[2.375rem]">
        {sent ? "Check your email." : "Set a new password."}
      </h1>
      <p className="mt-3 text-base text-muted-foreground">
        {sent ? (
          <>
            If there’s a shop for this email, we sent it a code of {RESET_CODE_LENGTH} letters and numbers.
            <span className="block truncate font-semibold text-foreground">{email.trim()}</span>
          </>
        ) : (
          "We’ll email you a code."
        )}
      </p>

      {sent ? (
        <div className="mt-6 flex flex-col gap-5">
          <CodeInput value={code} onChange={setCode} length={RESET_CODE_LENGTH} letters disabled={pending} autoFocus />
          <PasswordField value={password} onChange={setPassword} autoComplete="new-password" hint="At least 8 characters." />
        </div>
      ) : (
        <div className="mt-6">
          <EmailField value={email} onChange={setEmail} />
          {human.check}
        </div>
      )}

      <SubmitButton pending={pending} pendingLabel={sent ? "Saving…" : "Sending…"}>
        {sent ? "Save password" : "Send code"}
      </SubmitButton>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        {sent && <SendAgain onSent={() => setCode("")} />}
        <Link href="/sign-in" className="font-semibold text-primary underline underline-offset-4">
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
