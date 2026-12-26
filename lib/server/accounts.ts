import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { AuditDraft } from "../audit";
import { appendAudit } from "./audit-log";
import { isDuplicate, query, tx, type Query } from "./db/client";
import { allowAll, clearOldLimits, forget, sha256 } from "./db/limits";
import { uuidv7 } from "./ids";
import { hashPassword, verifyPassword } from "./password";

/**
 * Seller accounts: email, password and an emailed 6-digit code. This is real access control.
 * Nothing here knows about cookies or sends an email; app/actions.ts does both.
 * Kept in the database: a scrypt hash of the password, and only the sha256 of codes and
 * session tokens. GATE: IDEA-WP-22-3, IDEA-WP-22-19
 */
export const MIN_SELLER_PASSWORD = 8;
const MAX_PASSWORD = 200;
export const CODE_MINUTES = 15;
const CODE_TRIES = 5;
export const SESSION_DAYS = 30;

/** Something the seller can put right; the message is shown to them. */
export class AccountError extends Error {}

const WAIT = "Too many tries. Wait a bit";

export function cleanEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email)) throw new AccountError("Enter your email");
  return email;
}

function newPassword(value: unknown): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < MIN_SELLER_PASSWORD) throw new AccountError(`Password: ${MIN_SELLER_PASSWORD}+ characters`);
  if (password.length > MAX_PASSWORD) throw new AccountError(`Password: ${MAX_PASSWORD} characters max`);
  return password;
}

const newToken = () => randomBytes(32).toString("base64url");

type Purpose = "sign_up" | "reset_password";
export type CodeSent = { purpose: Purpose; token: string; email: string; code: string };

/**
 * Phones on one mobile network often share an address, so the limit for an address is loose.
 * The one for an email is for everybody together, so it is far above what one person can use
 * up (five an hour): a stranger cannot stop a seller from asking for a code.
 */
async function allowCode(purpose: Purpose, email: string, ip: string): Promise<void> {
  const allowed = await allowAll(query, [
    ["code-ip", ip, 30, 60],
    ["code-ip-day", ip, 60, 24 * 60],
    ["code", `${email} ${ip}`, 5, 60],
    [`code-email:${purpose}`, email, 20, purpose === "sign_up" ? 24 * 60 : 60],
  ]);
  if (!allowed) throw new AccountError(WAIT);
}

/**
 * Six digits to confirm an email. A new password needs a longer code: whoever asks for one may
 * guess at it, and over many emails and many days six digits would be guessed.
 */
const RESET_LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0, 1, I or O, which look alike
export const RESET_CODE_LENGTH = 8;

function newCode(purpose: Purpose): string {
  if (purpose === "sign_up") return String(randomInt(1_000_000)).padStart(6, "0");
  return Array.from({ length: RESET_CODE_LENGTH }, () => RESET_LETTERS[randomInt(RESET_LETTERS.length)]).join("");
}

async function makeCode(purpose: Purpose, email: string, passwordHash: string | null): Promise<CodeSent> {
  const token = newToken();
  const code = newCode(purpose);
  await query("DELETE FROM email_codes WHERE expires_at < now() - interval '1 day'");
  await clearOldLimits(query);
  await query(
    `INSERT INTO email_codes (token_hash, email, purpose, code_hash, password_hash, expires_at)
     VALUES ($1,$2,$3,$4,$5, now() + make_interval(mins => $6::int))`,
    [sha256(token), email, purpose, sha256(`${token}:${code}`), passwordHash, CODE_MINUTES],
  );
  return { purpose, token, email, code };
}

type CodeRow = { email: string; code_hash: string; password_hash: string | null };

/** Counts the try first, so guessing many at once cannot pass the limit. */
async function checkCode(purpose: Purpose, token: string, code: string): Promise<CodeRow> {
  const [row] = await query<CodeRow>(
    `UPDATE email_codes SET wrong_tries = wrong_tries + 1
      WHERE token_hash = $1 AND purpose = $2 AND expires_at > now() AND wrong_tries < $3
      RETURNING email, code_hash, password_hash`,
    [sha256(token), purpose, CODE_TRIES],
  );
  if (!row) throw new AccountError("Code expired. Get a new one");
  const given = Buffer.from(sha256(`${token}:${code}`));
  if (!timingSafeEqual(given, Buffer.from(row.code_hash))) throw new AccountError("Wrong code");
  return row;
}

const audit = (q: Query, action: AuditDraft["action"], sellerId: string) => appendAudit(q, [{ action, actor: "seller", workspace: sellerId }]);

/* ---------- sign up ---------- */

export async function startSignUp(rawEmail: unknown, rawPassword: unknown, ip: string): Promise<CodeSent> {
  const email = cleanEmail(rawEmail);
  const password = newPassword(rawPassword);
  await allowCode("sign_up", email, ip);
  if ((await query("SELECT 1 FROM sellers WHERE email = $1", [email])).length) throw new AccountError("Email in use. Sign in");
  return makeCode("sign_up", email, await hashPassword(password));
}

/** The account is made here, once the code proves the address is theirs. */
export async function finishSignUp(token: string, code: string): Promise<{ sellerId: string; email: string }> {
  const row = await checkCode("sign_up", token, code);
  if (!row.password_hash) throw new Error("sign-up code without a password");
  const id = uuidv7();
  try {
    await tx(async (q) => {
      const used = await q("DELETE FROM email_codes WHERE token_hash = $1 RETURNING email", [sha256(token)]);
      if (!used.length) throw new AccountError("Code expired. Get a new one");
      await q("INSERT INTO sellers (id, email, password_hash, email_verified_at) VALUES ($1,$2,$3,now())", [id, row.email, row.password_hash]);
      await audit(q, "account.created", id);
    });
  } catch (err) {
    if (isDuplicate(err)) throw new AccountError("Email in use. Sign in");
    throw err;
  }
  return { sellerId: id, email: row.email };
}

/** A fresh code for whatever this browser was in the middle of. The old one stops working. */
export async function resendCode(token: string, ip: string): Promise<CodeSent> {
  const [row] = await query<{ email: string; purpose: Purpose; password_hash: string | null }>(
    "SELECT email, purpose, password_hash FROM email_codes WHERE token_hash = $1",
    [sha256(token)],
  );
  if (!row) throw new AccountError("Start again");
  await allowCode(row.purpose, row.email, ip);
  const sent = await makeCode(row.purpose, row.email, row.password_hash);
  await query("DELETE FROM email_codes WHERE token_hash = $1", [sha256(token)]);
  if (row.purpose === "reset_password" && !(await sellerIdFor(row.email))) return { ...sent, code: "" };
  return sent;
}

/* ---------- sign in ---------- */

// Checked when there is no such account, so both answers take as long.
let decoy: Promise<string> | undefined;

export async function checkSignIn(rawEmail: unknown, rawPassword: unknown, ip: string): Promise<string> {
  const email = cleanEmail(rawEmail);
  const password = typeof rawPassword === "string" ? rawPassword : "";
  // The tight limit is for one address trying one account, so a stranger cannot easily lock a seller out.
  const pair = `${email} ${ip}`;
  const allowed = await allowAll(query, [
    ["sign-in-ip", ip, 200, 15],
    ["sign-in", pair, 10, 15],
    ["sign-in-email", email, 100, 15],
  ]);
  if (!allowed) throw new AccountError("Too many tries. Wait 15 minutes");

  const [seller] = await query<{ id: string; password_hash: string }>("SELECT id, password_hash FROM sellers WHERE email = $1", [email]);
  decoy ??= hashPassword(newToken());
  const right = password.length <= MAX_PASSWORD && (await verifyPassword(password, seller?.password_hash ?? (await decoy)));
  if (!seller || !right) throw new AccountError("Wrong email or password");
  await forget(query, "sign-in", pair);
  return seller.id;
}

/* ---------- forgotten password ---------- */

async function sellerIdFor(email: string): Promise<string | null> {
  const [row] = await query<{ id: string }>("SELECT id FROM sellers WHERE email = $1", [email]);
  return row?.id ?? null;
}

/** Looks the same to the browser whether or not there is an account; `code` is "" when there is none. */
export async function startReset(rawEmail: unknown, ip: string): Promise<CodeSent> {
  const email = cleanEmail(rawEmail);
  await allowCode("reset_password", email, ip);
  const sent = await makeCode("reset_password", email, null);
  return (await sellerIdFor(email)) ? sent : { ...sent, code: "" };
}

/** Sets the new password and signs every other browser out. */
export async function finishReset(token: string, code: string, rawPassword: unknown): Promise<{ sellerId: string; email: string }> {
  const password = newPassword(rawPassword);
  const { email } = await checkCode("reset_password", token, code.toUpperCase());
  const hash = await hashPassword(password);
  return tx(async (q) => {
    const used = await q("DELETE FROM email_codes WHERE token_hash = $1 RETURNING email", [sha256(token)]);
    const [seller] = await q<{ id: string }>("UPDATE sellers SET password_hash = $2, updated_at = now() WHERE email = $1 RETURNING id", [email, hash]);
    if (!used.length || !seller) throw new AccountError("Code expired. Get a new one");
    await q("DELETE FROM email_codes WHERE email = $1 AND purpose = 'reset_password'", [email]);
    await q("DELETE FROM seller_sessions WHERE seller_id = $1", [seller.id]);
    await audit(q, "account.password_changed", seller.id);
    return { sellerId: seller.id, email };
  });
}

/* ---------- emails that can be missed ---------- */

/** Raise the first one with the email plan: on the free one, Resend sends 100 a day. */
export const NOTICES_A_DAY = 50;
export const NOTICES_A_SELLER = 6;

/**
 * Whether "welcome" or "you just logged in" may still go out today. A sign-up fails when its
 * code cannot be sent, so these may never use up the day's emails. GATE: IDEA-WP-22-23
 */
export async function allowNotice(sellerId: string): Promise<boolean> {
  return allowAll(query, [
    ["notice", sellerId, NOTICES_A_SELLER, 24 * 60],
    ["notice-all", "all", NOTICES_A_DAY, 24 * 60],
  ]);
}

/* ---------- sessions ---------- */

export async function createSession(sellerId: string): Promise<{ token: string; expires: Date }> {
  const token = newToken();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await query("DELETE FROM seller_sessions WHERE expires_at < now()");
  await query("INSERT INTO seller_sessions (token_hash, seller_id, expires_at) VALUES ($1,$2,$3)", [sha256(token), sellerId, expires.toISOString()]);
  return { token, expires };
}

export async function sessionSeller(token: string): Promise<{ id: string; email: string } | null> {
  const [row] = await query<{ id: string; email: string }>(
    `SELECT s.id, s.email FROM seller_sessions t JOIN sellers s ON s.id = t.seller_id
      WHERE t.token_hash = $1 AND t.expires_at > now()`,
    [sha256(token)],
  );
  return row ?? null;
}

export async function endSession(token: string): Promise<void> {
  await query("DELETE FROM seller_sessions WHERE token_hash = $1", [sha256(token)]);
}
