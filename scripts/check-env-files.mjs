/**
 * OpenNext copies every `.env`, `.env.local`, `.env.<mode>` and `.env.<mode>.local` file into the Worker bundle
 * (`.open-next/cloudflare/next-env.mjs`), so anything secret in them would be uploaded with the code.
 * Worker secrets belong in `.dev.vars` (local) and `wrangler secret put` (deployed).
 *
 *   node scripts/check-env-files.mjs           # fail when a bundled env file defines a secret-looking key
 *   node scripts/check-env-files.mjs --warn    # report only (used by `npm run preview`, which stays local)
 *
 * Prints file and key names only, never values.
 */
import fs from "node:fs";

const FILES = [".env", ".env.local"].concat(
  ["production", "development", "test"].flatMap((mode) => [`.env.${mode}`, `.env.${mode}.local`]),
);
const SECRET = /(SECRET|TOKEN|PASSWORD|PRIVATE|CREDENTIAL|API_?KEY|_KEY$)/i;

const findings = [];
for (const file of FILES) {
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    const [, key, value] = m;
    if (key.startsWith("NEXT_PUBLIC_") || !SECRET.test(key)) continue;
    if (value.replace(/^["']|["']$/g, "").trim() === "") continue;
    findings.push(`${file}: ${key}`);
  }
}

if (findings.length) {
  const warnOnly = process.argv.includes("--warn");
  const lines = [
    `${warnOnly ? "Warning" : "Refusing to build for Cloudflare"}: these env files are bundled into the Worker by OpenNext and define secret-looking values:`,
    ...findings.map((f) => `  - ${f}`),
    "Move them out of .env* files (Worker secrets: .dev.vars locally, `npx wrangler secret put <NAME>` when deployed).",
  ];
  console[warnOnly ? "warn" : "error"](lines.join("\n"));
  if (!warnOnly) process.exit(1);
}
