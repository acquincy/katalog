// Copies a shop made before accounts were real into the database, with its photos:
//   pnpm shop:import .data/web/db.json you@example.com
// It makes a seller for that email with a password nobody knows; use "Forgot password?" to
// set one. Reads .env.local, so it writes wherever the app would (the local database unless
// DATABASE_URL is set). Stop the app first when using the local one. GATE: IDEA-WP-22-19
import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";

// The app's files import each other without ".ts", and Next.js without ".js"; Node needs both.
registerHooks({
  resolve(specifier, context, next) {
    if (/^next\/\w+$/.test(specifier)) return next(`${specifier}.js`, context);
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) {
      try {
        return next(`${specifier}.ts`, context);
      } catch {
        // not one of ours: let Node say so
      }
    }
    return next(specifier, context);
  },
});

const [file, rawEmail] = process.argv.slice(2);
if (!file || !rawEmail) {
  console.error("Use: pnpm shop:import <path to db.json> <email>");
  process.exit(1);
}
try {
  process.loadEnvFile(path.join(import.meta.dirname, "..", ".env.local"));
} catch (err) {
  if (err.code !== "ENOENT") throw err;
}

const { cleanEmail } = await import("../lib/server/accounts.ts");
const { tx } = await import("../lib/server/db/client.ts");
const { saveShop } = await import("../lib/server/db/shops.ts");
const { getPhoto, photoExt, putPhoto } = await import("../lib/server/media-storage.ts");
const { hashPassword } = await import("../lib/server/password.ts");
const { uuidv7 } = await import("../lib/server/ids.ts");

const email = cleanEmail(rawEmail);
const db = JSON.parse(await fs.readFile(file, "utf8"));
if (!db.shop) {
  console.error("There is no shop in that file.");
  process.exit(1);
}

const uploads = path.join(import.meta.dirname, "..", ".data", "web", "uploads");
const photos = [db.shop.logo, ...db.products.flatMap((p) => p.images)].filter((n) => n && photoExt(n));
let copied = 0;
for (const name of new Set(photos)) {
  if (await getPhoto(name)) continue;
  const bytes = await fs.readFile(path.join(uploads, name)).catch(() => null);
  if (!bytes) console.warn(`Missing photo: ${name}`);
  else {
    await putPhoto(name, new Uint8Array(bytes));
    copied++;
  }
}

await tx(async (q) => {
  const id = uuidv7();
  await q("INSERT INTO sellers (id, email, password_hash, email_verified_at) VALUES ($1,$2,$3,now())", [
    id, email, await hashPassword(randomBytes(32).toString("hex")),
  ]);
  await saveShop(q, id, { version: 1, shop: null, products: [] }, db);
});
console.log(`@${db.shop.slug}: ${db.products.length} products and ${copied} photos copied. Set a password at /forgot-password.`);
process.exit(0);
