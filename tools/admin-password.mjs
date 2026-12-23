// Sets the password for /admin: pnpm admin:password
// Asks for it twice (each letter shows as a *) and saves only its hash, in .env.local,
// which git ignores. Changing it signs every admin browser out. GATE: IDEA-WP-22-18
import { promises as fs } from "node:fs";
import path from "node:path";
import { hashPassword, MIN_PASSWORD } from "../lib/server/password.ts";

const KEY = "KATALOG_ADMIN_PASSWORD_HASH";
const FILE = path.join(import.meta.dirname, "..", ".env.local");

function ask(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) {
    console.error("Run this in a terminal, so the password is not left in a file or a command history.");
    process.exit(1);
  }
  return new Promise((resolve) => {
    let typed = "";
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\u0003") process.exit(130); // Ctrl+C
        if (ch === "\r" || ch === "\n") {
          stdin.off("data", onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write("\n");
          return resolve(typed);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (typed) stdout.write("\b \b");
          typed = typed.slice(0, -1);
        } else if (ch >= " ") {
          typed += ch;
          stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
  });
}

const password = await ask(`New admin password (${MIN_PASSWORD} characters or more): `);
if (password.length < MIN_PASSWORD) {
  console.error(`Too short: ${MIN_PASSWORD} characters or more. Nothing was changed.`);
  process.exit(1);
}
if ((await ask("Type it again: ")) !== password) {
  console.error("They don't match. Nothing was changed.");
  process.exit(1);
}

const old = await fs.readFile(FILE, "utf8").catch((err) => {
  if (err.code === "ENOENT") return "";
  throw err;
});
const lines = old.split(/\r?\n/).filter((line) => line && !line.startsWith(`${KEY}=`));
await fs.writeFile(FILE, [...lines, `${KEY}=${await hashPassword(password)}`, ""].join("\n"), "utf8");
console.log("Saved. Sign in at /admin. If the app is running with pnpm start, restart it first.");
