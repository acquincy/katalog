import path from "node:path";

/** Where this computer keeps the local database, photos and unsent emails. Not used on Vercel. */
export const DATA_DIR =
  process.env.KATALOG_DATA_DIR ?? path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "web");
