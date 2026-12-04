/**
 * Nightly maintenance: back up the database, then apply the retention period.
 *   npm run db:backup                 → backups/<date_time>/<collection>.ejson.gz, keeps the newest 14
 *   npm run db:backup -- --keep 30    → keep the newest 30 backups instead
 *   npm run db:backup -- --dir D:/hotel-backups   → write somewhere else (e.g. an external drive)
 *
 * Backups contain guest data: keep them on this machine or an encrypted drive. backups/ is git-ignored.
 * Restore with `npm run db:restore -- <backup folder> --confirm`.
 */
import { createWriteStream, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { createGzip } from "node:zlib";
import { BSON } from "mongodb";

import { defaultSettings } from "@/lib/settings";
import { purgeExpiredAudits } from "@/server/audit-data";
import { collectionsOf, connect, disconnect } from "@/server/mongo";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const root = resolve(arg("dir") ?? "backups");
  const keep = Math.max(1, Number(arg("keep") ?? 14) || 14);
  const db = await connect();
  // Folder named in this computer's local time, e.g. 2026-12-04_0300.
  const n = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  const stamp = `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}_${pad(n.getHours())}${pad(n.getMinutes())}`;
  const dir = join(root, stamp);
  mkdirSync(dir, { recursive: true });

  // Sessions are short-lived login tokens — not worth restoring.
  const names = (await db.listCollections({}, { nameOnly: true }).toArray())
    .map((c) => c.name)
    .filter((n) => n !== "sessions" && !n.startsWith("system."));

  let total = 0;
  for (const name of names) {
    const cursor = db.collection(name).find({});
    let count = 0;
    async function* lines() {
      for await (const doc of cursor) {
        count++;
        yield BSON.EJSON.stringify(doc, { relaxed: false }) + "\n";
      }
    }
    await pipeline(Readable.from(lines()), createGzip(), createWriteStream(join(dir, `${name}.ejson.gz`)));
    console.log(`  ${name.padEnd(14)} ${count.toLocaleString()} document(s)`);
    total += count;
  }
  console.log(`Backed up ${total.toLocaleString()} documents to ${dir}`);

  // Keep only the newest backups.
  const old = readdirSync(root)
    .filter((d) => /^\d{4}-\d{2}-\d{2}_\d{4}$/.test(d) && statSync(join(root, d)).isDirectory())
    .sort()
    .reverse()
    .slice(keep);
  for (const d of old) rmSync(join(root, d), { recursive: true, force: true });
  if (old.length) console.log(`Removed ${old.length} older backup(s); keeping the newest ${keep}.`);

  // Retention period from Settings (deletes expired audits after they are in this backup).
  const c = collectionsOf(db);
  const settings = await c.settings.findOne({ _id: "hotel" });
  const days = settings?.retentionDays ?? defaultSettings.retentionDays;
  const purged = await purgeExpiredAudits(c, days);
  console.log(
    days > 0
      ? `Retention (${days} days): ${purged.length ? `deleted ${purged.join(", ")}` : "nothing to delete"}.`
      : "Retention: keep forever (Settings)."
  );
  if (!existsSync(dir)) throw new Error("Backup folder disappeared.");
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(disconnect);
