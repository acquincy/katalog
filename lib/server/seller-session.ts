import { cookies } from "next/headers";
import { cache } from "react";
import { CODE_MINUTES, createSession, endSession, sessionSeller } from "./accounts";
import { isHttps } from "./request";

/**
 * Which seller this browser is signed in as. The cookie holds a random token and the database
 * decides what it means, so making one up gets nowhere. Every seller read and write asks here.
 * GATE: IDEA-WP-22-19
 */
// next.config.ts reads the same name to choose between the landing page and the dashboard.
export const SESSION_COOKIE = "katalog_session";
const CODE_COOKIE = "katalog_code";

/** For an action called by someone who is not (or no longer) signed in. */
export class SignedOutError extends Error {
  constructor() {
    super("Sign in again");
  }
}

export const currentSeller = cache(async (): Promise<{ id: string; email: string } | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sessionSeller(token) : null;
});

export async function openSession(sellerId: string): Promise<void> {
  const jar = await cookies();
  const before = jar.get(SESSION_COOKIE)?.value;
  if (before) await endSession(before);
  const { token, expires } = await createSession(sellerId);
  jar.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: await isHttps(), path: "/", expires });
}

export async function closeSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  jar.delete(SESSION_COOKIE);
  if (token) await endSession(token);
}

/* ---------- the code this browser is waiting for ---------- */

export async function rememberCode(token: string): Promise<void> {
  (await cookies()).set(CODE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: await isHttps(),
    path: "/",
    maxAge: CODE_MINUTES * 60 * 4, // outlives the code, so "Send a new code" still works after it
  });
}

export const waitingCode = async (): Promise<string> => (await cookies()).get(CODE_COOKIE)?.value ?? "";
export const forgetCode = async (): Promise<void> => void (await cookies()).delete(CODE_COOKIE);
