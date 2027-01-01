import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepPhotosAwake } from "./keep-awake";

beforeEach(() => {
  vi.stubEnv("PHOTOS_S3_ENDPOINT", "https://abc123.storage.supabase.co/storage/v1/s3");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const answer = (response: () => Response) => {
  const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => response());
  vi.stubGlobal("fetch", fetch);
  return fetch;
};

it("asks the photo project's database the time, whichever way its address is written", async () => {
  const fetch = answer(() => Response.json("2027-01-01T01:00:00.123456+00:00"));
  await keepPhotosAwake();
  vi.stubEnv("PHOTOS_S3_ENDPOINT", "https://abc123.supabase.co/storage/v1/s3/");
  await keepPhotosAwake();
  for (const [url, init] of fetch.mock.calls) {
    expect(url).toBe("https://abc123.supabase.co/rest/v1/rpc/keep_awake");
    expect(init.method).toBe("POST");
    // a publishable key is refused as a Bearer token
    expect(init.headers).toEqual({ apikey: "sb_publishable_test", "Content-Type": "application/json" });
  }
});

it("fails out loud when the project is paused, the function is missing or the answer is no time", async () => {
  answer(() => Response.json({ message: "no" }, { status: 540 }));
  await expect(keepPhotosAwake()).rejects.toThrow("540");
  answer(() => Response.json({ code: "PGRST202" }, { status: 404 }));
  await expect(keepPhotosAwake()).rejects.toThrow("404");
  answer(() => Response.json(null));
  await expect(keepPhotosAwake()).rejects.toThrow("no time");
});

it("sends the key nowhere when a setting is missing or the address is not Supabase's", async () => {
  const fetch = answer(() => Response.json("2027-01-01T01:00:00Z"));
  for (const address of ["", "https://s3.example.com/x", "https://abc123.supabase.co.example.com/x", "http://abc123.supabase.co/x"]) {
    vi.stubEnv("PHOTOS_S3_ENDPOINT", address);
    await expect(keepPhotosAwake()).rejects.toThrow("PHOTOS_S3_ENDPOINT");
  }
  vi.stubEnv("PHOTOS_S3_ENDPOINT", "https://abc123.supabase.co/storage/v1/s3");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");
  await expect(keepPhotosAwake()).rejects.toThrow("SUPABASE_PUBLISHABLE_KEY");
  expect(fetch).not.toHaveBeenCalled();
});
