import { access, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanPage } from "../feedback";

const dir = await mkdtemp(path.join(os.tmpdir(), "katalog-services-"));
vi.stubEnv("KATALOG_DATA_DIR", dir);
const { sendEmail } = await import("./email/send");
const { feedbackReplyMail, loginMail, newFeedbackMail, passwordChangedMail, resetPasswordMail, verifyEmailMail, welcomeMail } = await import("./email/templates");
const { getPhoto, photoExt, photoPixels, putPhoto, sniffPhoto } = await import("./media-storage");
const { isHuman } = await import("./human");
const { logError } = await import("./log");

const NAME = "01a28ef9-5ad0-7fe8-a966-311d73879d58.jpg";
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const SITE = "https://example.com";
const mail = verifyEmailMail("012345", 15, SITE);

afterAll(() => rm(dir, { recursive: true, force: true }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("emails", () => {
  beforeEach(() => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("KATALOG_EMAIL_FROM", "Katalog <hello@example.com>");
  });

  it("sends through Resend, once per email even when it tries again", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({ name: "internal" }, { status: 500 })).mockResolvedValueOnce(Response.json({ id: "1" }));
    vi.stubGlobal("fetch", fetch);
    await sendEmail("a@example.com", mail, { replyTo: "b@example.com" });
    expect(fetch).toHaveBeenCalledTimes(2);
    const [first, second] = fetch.mock.calls;
    expect(first[0]).toBe("https://api.resend.com/emails");
    expect(first[1].headers["Idempotency-Key"]).toBe(second[1].headers["Idempotency-Key"]);
    expect(first[1].headers["User-Agent"]).toBeTruthy();
    expect(JSON.parse(first[1].body)).toMatchObject({ from: "Katalog <hello@example.com>", to: ["a@example.com"], reply_to: "b@example.com" });
  });

  it("does not try again when the day's emails are used up, and its error names no address", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ name: "daily_quota_exceeded", message: "a@example.com" }, { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    await expect(sendEmail("a@example.com", mail)).rejects.toThrow("Resend answered 429 daily_quota_exceeded");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("without a key: saves the email on this computer, but fails on Vercel", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.spyOn(console, "info").mockImplementation(() => {});
    await sendEmail("a@example.com", mail);
    const [saved] = (await readdir(path.join(dir, "outbox"))).filter((f) => f.endsWith(".txt"));
    expect(await readFile(path.join(dir, "outbox", saved), "utf8")).toContain("012345");
    vi.stubEnv("VERCEL", "1");
    await expect(sendEmail("a@example.com", mail)).rejects.toThrow("not set");
  });

  it("shows what people typed as words, never as HTML", () => {
    const bad = `<img src=x onerror="alert(1)">`;
    const made = [
      newFeedbackMail({ kind: "idea", message: bad, page: "/", from: "a seller", origin: "https://example.com" }),
      feedbackReplyMail({ message: bad, reply: bad, origin: "https://example.com" }),
    ];
    for (const m of made) {
      expect(m.html).not.toContain("<img src=x");
      expect(m.html).toContain("&lt;img");
    }
    expect(newFeedbackMail({ kind: "idea", message: "one\r\nBcc: x@example.com", page: "", from: "a visitor", origin: "" }).subject).not.toMatch(/[\r\n]/);
  });
});

describe("how emails look", () => {
  const at = new Date("2026-12-24T19:22:00Z");
  const all = {
    code: mail,
    reset: resetPasswordMail("ABCD2345", 15, SITE),
    changed: passwordChangedMail(SITE),
    welcome: welcomeMail(SITE),
    login: loginMail({ device: "Chrome on Android", at, origin: SITE }),
    idea: newFeedbackMail({ kind: "idea", message: "More colours", page: "/", from: "a seller", origin: SITE }),
    reply: feedbackReplyMail({ message: "More colours", reply: "Done", origin: SITE }),
  };

  it("shows only pictures that exist, and says the sign's words when pictures are off", async () => {
    for (const { html } of Object.values(all)) {
      const pictures = [...html.matchAll(/<img src="https:\/\/example\.com(\/email\/[\w-]+\.png)\?v=\d+"/g)];
      expect(pictures.length).toBe(html.split("<img").length - 1);
      expect(pictures.length).toBeGreaterThan(0);
      for (const [, file] of pictures) await access(path.join(process.cwd(), "public", file));
      expect(html).toMatch(/<h1[^>]*><img [^>]*alt="[^"]+"/);
    }
  });

  it("tells a seller which device logged in, when in Lagos, and what to do if it was not them", () => {
    for (const body of [all.login.text, all.login.html]) {
      expect(body).toContain("Chrome on Android");
      expect(body).toMatch(/24 Dec, (<span[^>]*>)?8:22\spm, Lagos time/);
      expect(body).toContain(`${SITE}/forgot-password`);
    }
  });

  it("sends a new seller to set up the shop", () => {
    expect(all.welcome.subject).toBe("Welcome to Katalog");
    for (const body of [all.welcome.text, all.welcome.html]) expect(body).toContain(`${SITE}/welcome`);
  });

  it("keeps a code in one piece, so it can be copied", () => {
    expect(all.code.html).toContain(">012345<");
    expect(all.reset.html).toContain(">ABCD2345<");
  });
});

describe("photos", () => {
  it("are known by what they are, not by what they are called", () => {
    expect(sniffPhoto(JPG)).toBe("jpg");
    expect(sniffPhoto(new TextEncoder().encode("RIFF1234WEBPVP8 "))).toBe("webp");
    expect(sniffPhoto(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffPhoto(new Uint8Array())).toBeNull();
    for (const name of ["../db.json", "a.jpg", `${NAME}/..`, NAME.replace("jpg", "svg")]) expect(photoExt(name)).toBeNull();
  });

  it("say how big they are, however they are saved", () => {
    const bytes = (...parts: (string | number[])[]) => new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
    const png = bytes([0x89], "PNG", [13, 10, 26, 10, 0, 0, 0, 13], "IHDR", [0, 1, 0, 0, 0, 1, 0, 0]);
    expect(photoPixels(png)).toBe(65536 * 65536);
    // an APP0 part first, then the frame: 1200 wide, 900 high
    const jpg = bytes([0xff, 0xd8, 0xff, 0xe0, 0, 4, 1, 2, 0xff, 0xc2, 0, 17, 8, 0x03, 0x84, 0x04, 0xb0, 3, 1]);
    expect(photoPixels(jpg)).toBe(1200 * 900);
    expect(photoPixels(bytes("RIFF1234WEBPVP8X", [10, 0, 0, 0, 0, 0, 0, 0], [0xff, 0x3f, 0, 0xff, 0x1f, 0]))).toBe(16384 * 8192);
    expect(photoPixels(bytes("RIFF1234WEBPVP8 ", [0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a], [0x20, 0x03, 0x58, 0x02]))).toBe(800 * 600);
    expect(photoPixels(JPG)).toBeNull();
    expect(photoPixels(new Uint8Array())).toBeNull();
  });

  it("are kept in a folder here when there is no bucket", async () => {
    expect(await getPhoto(NAME)).toBeNull();
    await putPhoto(NAME, JPG);
    expect(await getPhoto(NAME)).toEqual(JPG);
    await expect(putPhoto("../x.jpg", JPG)).rejects.toThrow();
  });

  it("go to the private bucket with a signature, and never fall back to a folder on Vercel", async () => {
    for (const [k, v] of Object.entries({ PHOTOS_S3_ENDPOINT: "https://ref.storage.supabase.co/storage/v1/s3/", PHOTOS_S3_REGION: "eu-central-1", PHOTOS_S3_ACCESS_KEY_ID: "id", PHOTOS_S3_SECRET_ACCESS_KEY: "secret", PHOTOS_S3_BUCKET: "photos-test" })) vi.stubEnv(k, v);
    const fetch = vi.fn(async (request: Request) => (request.method === "PUT" ? new Response() : new Response("no", { status: 404 })));
    vi.stubGlobal("fetch", fetch);
    await putPhoto(NAME, JPG);
    const request = fetch.mock.calls[0][0];
    expect(request.url).toBe(`https://ref.storage.supabase.co/storage/v1/s3/photos-test/photos/${NAME}`);
    expect(request.headers.get("authorization")).toMatch(/^AWS4-HMAC-SHA256 Credential=id\/\d{8}\/eu-central-1\/s3/);
    expect(await getPhoto(NAME)).toBeNull();
    vi.stubEnv("PHOTOS_S3_BUCKET", "");
    vi.stubEnv("VERCEL", "1");
    await expect(getPhoto(NAME)).rejects.toThrow("PHOTOS_S3_");
  });
});

describe("the check for a person", () => {
  const ask = (answer: object) => {
    vi.stubEnv("TURNSTILE_SECRET", "secret");
    vi.stubEnv("KATALOG_PUBLIC_URL", "https://katalog.example");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(answer)));
    return isHuman("token", "sign-up", "1.2.3.4");
  };
  const good = { success: true, action: "sign-up", hostname: "www.katalog.example" };

  it("takes only a pass made for this form on this site", async () => {
    expect(await ask(good)).toBe(true);
    expect(await ask({ ...good, success: false })).toBe(false);
    expect(await ask({ ...good, action: "reset-password" })).toBe(false);
    expect(await ask({ ...good, hostname: "evil.example" })).toBe(false);
    expect(await isHuman("", "sign-up", "1.2.3.4")).toBe(false);
  });

  it("says no when Cloudflare cannot be asked, and is needed on Vercel", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("TURNSTILE_SECRET", "secret");
    vi.stubEnv("KATALOG_PUBLIC_URL", "https://katalog.example");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await isHuman("token", "sign-up", "ip")).toBe(false);
    vi.stubEnv("TURNSTILE_SECRET", "");
    expect(await isHuman("", "sign-up", "ip")).toBe(true);
    vi.stubEnv("VERCEL", "1");
    await expect(isHuman("token", "sign-up", "ip")).rejects.toThrow("TURNSTILE_SECRET");
  });
});

it("logs a database error without the row it carries", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  logError("failed", Object.assign(new Error("violates check"), { detail: "Failing row contains (2348030000001)" }));
  expect(JSON.stringify(log.mock.calls)).toContain("violates check");
  expect(JSON.stringify(log.mock.calls)).not.toContain("2348030000001");
  log.mockRestore();
});

it("keeps only a plain page address with feedback", () => {
  expect(cleanPage("/s/amaka-styles/cart?c=P1x2")).toBe("/s/amaka-styles/cart");
  for (const bad of ["//evil.example", "https://evil.example", "/a b", "javascript:alert(1)", undefined, ["/x"]]) expect(cleanPage(bad)).toBe("");
});
