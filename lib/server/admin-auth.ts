import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { recordAudit } from "./audit-log";
import { query } from "./db/client";
import { allowAll, forget, sha256 } from "./db/limits";
import { verifyPassword } from "./password";
import { clientIp, isHttps } from "./request";

/**
 * Admin sign-in: a password checked against a scrypt hash, and a random session token of
 * which only the sha256 is kept. Every admin read (lib/server/admin.ts) and action
 * (app/admin/actions.ts) asks here first; hiding a link is never the guard.
 * GATE: IDEA-WP-22-18
 */
const COOKIE = "katalog_admin_session";
const SESSION_HOURS = 12;

/**
 * Passwords one address may try in a quarter of an hour, and everyone together. The second is
 * looser, or anyone on the internet could keep the admin out by guessing.
 */
const MAX_TRIES = 8;
const MAX_TRIES_ALL = 200;
const WINDOW_MINUTES = 15;

const passwordHash = () => process.env.KATALOG_ADMIN_PASSWORD_HASH?.trim() || null;

export const isAdminSetUp = () => passwordHash() !== null;

/** True when this browser holds a live admin session made with today's password. */
export const isAdmin = cache(async (): Promise<boolean> => {
  const token = (await cookies()).get(COOKIE)?.value;
  const stored = passwordHash();
  if (!token || !stored) return false;
  const rows = await query("SELECT 1 FROM admin_sessions WHERE token_hash = $1 AND password_hash = $2 AND expires_at > now()", [
    sha256(token), sha256(stored),
  ]);
  return rows.length > 0;
});

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/sign-in");
}

export type SignInResult = "ok" | "wrong" | "wait" | "not-set-up";

export async function signInAdmin(password: string): Promise<SignInResult> {
  const stored = passwordHash();
  if (!stored) return "not-set-up";
  // counted before the slow check, so many tries at once cannot slip past the limit
  const ip = await clientIp();
  const allowed = await allowAll(query, [
    ["admin-ip", ip, MAX_TRIES, WINDOW_MINUTES],
    ["admin", "all", MAX_TRIES_ALL, WINDOW_MINUTES],
  ]);
  if (!allowed) return "wait";
  if (password.length > 200 || !(await verifyPassword(password, stored))) {
    await recordAudit({ action: "admin.sign_in_failed", actor: "admin" });
    return "wrong";
  }
  await forget(query, "admin-ip", ip);

  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_HOURS * 3_600_000);
  await query("DELETE FROM admin_sessions WHERE expires_at < now()");
  await query("INSERT INTO admin_sessions (token_hash, password_hash, expires_at) VALUES ($1,$2,$3)", [sha256(token), sha256(stored), expires.toISOString()]);
  await recordAudit({ action: "admin.signed_in", actor: "admin" });

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "strict",
    secure: await isHttps(),
    path: "/", // not /admin: /media shows a taken-down photo to the admin only
    expires,
  });
  return "ok";
}

export async function signOutAdmin(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  jar.delete(COOKIE);
  if (token) await query("DELETE FROM admin_sessions WHERE token_hash = $1", [sha256(token)]);
}
