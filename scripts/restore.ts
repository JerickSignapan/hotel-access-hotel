/**
 * Restore a backup made by `npm run db:backup`. REPLACES the current data.
 *   npm run db:restore -- backups/2026-12-04_0300            → shows what would be restored
 *   npm run db:restore -- backups/2026-12-04_0300 --confirm  → replaces every collection in the backup
 * Stop the app first (or nobody should be using it) so no one writes while restoring.
 */
import { createReadStream, existsSync, readdirSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { createGunzip } from "node:zlib";
import { BSON, type Document } from "mongodb";

import { connect, disconnect, ensureIndexes } from "@/server/mongo";

async function* readDocs(file: string) {
  const rl = createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim()) yield BSON.EJSON.parse(line, { relaxed: false }) as Document;
}

async function main() {
  const dirArg = process.argv.slice(2).find((a) => !a.startsWith("-"));
  if (!dirArg) throw new Error("Pass the backup folder, e.g. npm run db:restore -- backups/2026-12-04_0300");
  const dir = resolve(dirArg);
  if (!existsSync(dir)) throw new Error(`Backup folder not found: ${dir}`);
  const files = readdirSync(dir).filter((f) => f.endsWith(".ejson.gz"));
  if (!files.length) throw new Error("No .ejson.gz files in that folder.");
  const confirm = process.argv.includes("--confirm");

  const db = await connect();
  console.log(`${confirm ? "Restoring" : "Would restore"} ${basename(dir)} into database "${db.databaseName}":`);
  for (const file of files) {
    const name = file.replace(/\.ejson\.gz$/, "");
    let count = 0;
    if (confirm) {
      const col = db.collection(name);
      await col.deleteMany({});
      let batch: Document[] = [];
      for await (const doc of readDocs(join(dir, file))) {
        batch.push(doc);
        count++;
        if (batch.length === 1000) {
          await col.insertMany(batch, { ordered: false });
          batch = [];
        }
      }
      if (batch.length) await col.insertMany(batch, { ordered: false });
    } else {
      for await (const _doc of readDocs(join(dir, file))) count++;
    }
    console.log(`  ${name.padEnd(14)} ${count.toLocaleString()} document(s)`);
  }
  if (confirm) {
    await ensureIndexes(db);
    console.log("Done. Everyone must sign in again.");
  } else {
    console.log("Nothing changed. Add --confirm to replace the current data with this backup.");
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(disconnect);
