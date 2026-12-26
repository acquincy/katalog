import { beforeAll, describe, expect, it } from "vitest";
import { allowNotice, checkSignIn, createSession, endSession, finishReset, finishSignUp, resendCode, sessionSeller, startReset, startSignUp } from "./accounts";
import { openLocal, query, setDatabase } from "./db/client";
import { clearOldLimits, sha256 } from "./db/limits";
import { addFeedback, allFeedback, answerFeedback, feedbackOf } from "./feedback-store";

const PASSWORD = "correct horse";
const wrongFor = (code: string) => (code === "000000" ? "111111" : "000000");

async function account(email: string): Promise<string> {
  const { token, code } = await startSignUp(email, PASSWORD, "test");
  return (await finishSignUp(token, code)).sellerId;
}

beforeAll(async () => {
  setDatabase(await openLocal());
}, 60_000);

describe("sign up", () => {
  it("makes the account only after the right code, and keeps no code or password readable", async () => {
    const sent = await startSignUp("  Amaka@Example.com ", PASSWORD, "ip");
    expect(sent.code).toMatch(/^\d{6}$/);
    expect(sent.email).toBe("amaka@example.com");
    await expect(finishSignUp(sent.token, wrongFor(sent.code))).rejects.toThrow("Wrong code");
    expect(await query("SELECT 1 FROM sellers WHERE email = 'amaka@example.com'")).toHaveLength(0);

    const stored = JSON.stringify(await query("SELECT * FROM email_codes"));
    for (const secret of [sent.token, sent.code, PASSWORD]) expect(stored).not.toContain(`"${secret}"`);

    const { sellerId: id, email } = await finishSignUp(sent.token, sent.code);
    expect(email).toBe("amaka@example.com");
    expect(await checkSignIn("AMAKA@example.com", PASSWORD, "ip")).toBe(id);
    await expect(finishSignUp(sent.token, sent.code)).rejects.toThrow("Code expired");
    await expect(startSignUp("amaka@example.com", PASSWORD, "ip")).rejects.toThrow("Email in use");
  });

  it("stops after five wrong codes, even for the right one", async () => {
    const { token, code } = await startSignUp("guess@example.com", PASSWORD, "ip");
    for (let i = 0; i < 5; i++) await expect(finishSignUp(token, wrongFor(code))).rejects.toThrow("Wrong code");
    await expect(finishSignUp(token, code)).rejects.toThrow("Code expired");
  });

  it("refuses an expired code", async () => {
    const { token, code } = await startSignUp("late@example.com", PASSWORD, "ip");
    await query("UPDATE email_codes SET expires_at = now() - interval '1 second' WHERE email = 'late@example.com'");
    await expect(finishSignUp(token, code)).rejects.toThrow("Code expired");
  });

  it("does not let a stranger's sign-up be finished with the owner's code", async () => {
    const stranger = await startSignUp("owner@example.com", "strangers password", "ip-1");
    const owner = await startSignUp("owner@example.com", PASSWORD, "ip-2");
    if (stranger.code !== owner.code) await expect(finishSignUp(stranger.token, owner.code)).rejects.toThrow("Wrong code");
    await finishSignUp(owner.token, owner.code);
    await expect(finishSignUp(stranger.token, stranger.code)).rejects.toThrow("Email in use");
    await checkSignIn("owner@example.com", PASSWORD, "ip");
  });

  it("replaces the code when a new one is asked for, and limits how many", async () => {
    let current = await startSignUp("again@example.com", PASSWORD, "ip");
    const first = current;
    for (let i = 0; i < 4; i++) current = await resendCode(current.token, "ip");
    await expect(finishSignUp(first.token, first.code)).rejects.toThrow("Code expired");
    await expect(resendCode(current.token, "ip")).rejects.toThrow("Too many tries");
    await finishSignUp(current.token, current.code);
  });

  it("checks the email and password", async () => {
    await expect(startSignUp("nope", PASSWORD, "ip")).rejects.toThrow("Enter your email");
    await expect(startSignUp("a@b.co>, x@y.co", PASSWORD, "ip")).rejects.toThrow("Enter your email");
    await expect(startSignUp("short@example.com", "1234567", "ip")).rejects.toThrow("8+ characters");
  });
});

describe("welcome and login emails", () => {
  it("stop at six a day for one seller, and at fifty for everybody", async () => {
    const sent = async (seller: string, tries: number) => {
      let went = 0;
      for (let i = 0; i < tries; i++) if (await allowNotice(seller)) went++;
      return went;
    };
    expect(await sent("busy", 9)).toBe(6);
    expect(await sent("other", 1)).toBe(1); // the busy one's extra tries cost nobody else
    let all = 7;
    for (let i = 0; i < 10; i++) all += await sent(`seller-${i}`, 6);
    expect(all).toBe(50);
  });
});

describe("sign in", () => {
  it("answers the same for a wrong password and an unknown email, then makes them wait", async () => {
    await account("tunde@example.com");
    await expect(checkSignIn("nobody@example.com", PASSWORD, "ip-9")).rejects.toThrow("Wrong email or password");
    for (let i = 0; i < 10; i++) {
      await expect(checkSignIn("tunde@example.com", "wrong", "ip-9")).rejects.toThrow("Wrong email or password");
    }
    await expect(checkSignIn("tunde@example.com", PASSWORD, "ip-9")).rejects.toThrow("Too many tries");
    await checkSignIn("tunde@example.com", PASSWORD, "the seller's own phone");
  }, 30_000);

  it("ends a session on log out and when it is old", async () => {
    const id = await account("session@example.com");
    const { token } = await createSession(id);
    expect((await sessionSeller(token))?.id).toBe(id);
    expect(await sessionSeller(id)).toBeNull();
    await endSession(token);
    expect(await sessionSeller(token)).toBeNull();
    const old = await createSession(id);
    await query("UPDATE seller_sessions SET expires_at = now() - interval '1 second'");
    expect(await sessionSeller(old.token)).toBeNull();
  });
});

describe("forgotten password", () => {
  it("changes the password and signs every browser out", async () => {
    const id = await account("forgot@example.com");
    const { token: session } = await createSession(id);
    const { token, code } = await startReset("forgot@example.com", "ip");
    expect(code).toMatch(/^[2-9A-HJ-NP-Z]{8}$/);
    await finishReset(token, code.toLowerCase(), "a new password");
    expect(await sessionSeller(session)).toBeNull();
    await expect(checkSignIn("forgot@example.com", PASSWORD, "ip")).rejects.toThrow("Wrong email or password");
    expect(await checkSignIn("forgot@example.com", "a new password", "ip")).toBe(id);
    await expect(finishReset(token, code, "another password")).rejects.toThrow("Code expired");
  });

  it("gives nothing away for an unknown email, and a sign-up code cannot reset", async () => {
    const unknown = await startReset("unknown@example.com", "ip");
    expect(unknown.token).toBeTruthy();
    expect(unknown.code).toBe("");
    expect((await resendCode(unknown.token, "ip")).code).toBe("");
    const signUp = await startSignUp("mixed@example.com", PASSWORD, "ip");
    await expect(finishReset(signUp.token, signUp.code, "a new password")).rejects.toThrow("Code expired");
  });
});

describe("limits", () => {
  it("keeps a stranger who is over their own limit from using up the seller's", async () => {
    const id = await account("kept@example.com");
    for (let i = 0; i < 40; i++) await checkSignIn("kept@example.com", "wrong", "stranger").catch(() => {});
    const [{ hits }] = await query<{ hits: number }>("SELECT hits FROM rate_limits WHERE key = $1", [`sign-in-email:${sha256("kept@example.com")}`]);
    expect(hits).toBe(10);
    expect(await checkSignIn("kept@example.com", PASSWORD, "home")).toBe(id);

    for (let i = 0; i < 8; i++) await startReset("kept@example.com", "stranger").catch(() => {});
    expect((await startReset("kept@example.com", "home")).code).not.toBe("");
  }, 30_000);

  it("stops one address asking for codes for many emails", async () => {
    for (let i = 0; i < 30; i++) await startReset(`flood${i}@example.com`, "flooder");
    await expect(startReset("flood31@example.com", "flooder")).rejects.toThrow("Too many tries");
    await startReset("flood31@example.com", "someone else");
  });

  it("clears counters whose time is up, and only those", async () => {
    await query("INSERT INTO rate_limits (key, hits, reset_at) VALUES ('old', 1, now() - interval '1 minute'), ('current', 1, now() + interval '1 hour')");
    await clearOldLimits(query);
    expect(await query("SELECT key FROM rate_limits WHERE key IN ('old', 'current')")).toEqual([{ key: "current" }]);
  });
});

describe("feedback", () => {
  it("goes round: sent, answered, seen by the sender only", async () => {
    const id = await account("loop@example.com");
    const other = await account("other@example.com");
    expect(await addFeedback({ sellerId: id, kind: "idea", message: "Let me sort products", page: "/products" }, "ip")).toBe(true);
    const [mine] = await feedbackOf(id);
    expect(mine).toMatchObject({ status: "new", reply: "", replied_at: null });
    expect(await feedbackOf(other)).toEqual([]);

    const first = await answerFeedback(mine.id, "looking", "Good idea");
    expect(first.notify).toEqual({ email: "loop@example.com", message: "Let me sort products" });
    expect((await answerFeedback(mine.id, "done", "Good idea")).notify).toBeNull();
    const [after] = await feedbackOf(id);
    expect(after).toMatchObject({ status: "done", reply: "Good idea" });
    expect(after.replied_at).not.toBeNull();
    expect((await answerFeedback("01a28ef9-5ad0-7fe8-a966-311d73879d58", "done", "")).found).toBe(false);
  });

  it("takes notes from people who are not signed in, ten a day", async () => {
    for (let i = 0; i < 10; i++) expect(await addFeedback({ sellerId: null, kind: "other", message: `n${i}`, page: "" }, "one-ip")).toBe(true);
    expect(await addFeedback({ sellerId: null, kind: "other", message: "n11", page: "" }, "one-ip")).toBe(false);
    const all = await allFeedback();
    expect(all.find((f) => f.message === "n0")).toMatchObject({ email: null, shop: null });
    const [anonymous] = all.filter((f) => f.message === "n1");
    expect((await answerFeedback(anonymous.id, "done", "Thanks")).notify).toBeNull();
  });
});
