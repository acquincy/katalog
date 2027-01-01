/**
 * Supabase pauses a free project after a week with too little database activity, and every photo
 * stops showing. Loading photos may not count, so a few times a day we ask its database the time.
 * It makes a pause unlikely; only a paid plan rules it out. docs/GO-LIVE.md step 3 has the setup.
 * GATE: IDEA-WP-22-24
 */
export async function keepPhotosAwake(): Promise<void> {
  const { PHOTOS_S3_ENDPOINT, SUPABASE_PUBLISHABLE_KEY } = process.env;
  if (!PHOTOS_S3_ENDPOINT || !SUPABASE_PUBLISHABLE_KEY) {
    throw new Error("PHOTOS_S3_ENDPOINT or SUPABASE_PUBLISHABLE_KEY is missing: nothing keeps the photo project awake. See .env.example.");
  }
  // The photos' address and the database's share a project name: <project>[.storage].supabase.co
  const project = /^https:\/\/([a-z0-9]+)(?:\.storage)?\.supabase\.co(?:\/|$)/.exec(PHOTOS_S3_ENDPOINT)?.[1];
  if (!project) throw new Error("PHOTOS_S3_ENDPOINT is not a Supabase address, so there is no project to keep awake.");

  const response = await fetch(`https://${project}.supabase.co/rest/v1/rpc/keep_awake`, {
    method: "POST",
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: "{}",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`the photo project did not answer: ${response.status}`);
  // The database's own clock: proof that the question reached it.
  const time: unknown = await response.json();
  if (typeof time !== "string" || Number.isNaN(Date.parse(time))) throw new Error("the photo project gave no time");
}
