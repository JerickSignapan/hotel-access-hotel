/**
 * Creates indexes and the first administrator from .env.local.
 *   npm run db:seed                              → create admin if missing
 *   npm run db:seed -- --reset-admin-password    → also reset its password
 *   npm run db:seed -- --sample-data             → load the sample audit if empty
 *   npm run db:seed -- --reset-sample-data       → remove and reload the sample audit
 *   npm run db:seed -- --remove-sample-data      → remove the sample audit (real uploads are kept)
 */
import { ObjectId } from "mongodb";

import { connect, disconnect, type UserDoc } from "@/server/mongo";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/server/password";
import { clearSampleData, hasSampleData, loadSampleData } from "./sample-data";

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.SEED_ADMIN_NAME?.trim();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "";
  const reset = process.argv.includes("--reset-admin-password");

  if (!email || !name) throw new Error("Set SEED_ADMIN_EMAIL and SEED_ADMIN_NAME in .env.local.");
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  const db = await connect(); // also creates indexes
  const users = db.collection<UserDoc>("users");
  const existing = await users.findOne({ email });

  const otherAdmin = existing ? null : await users.findOne({ role: "admin", active: true });
  if (!existing && otherAdmin) {
    console.log(
      `No user with SEED_ADMIN_EMAIL; an administrator already exists (${otherAdmin.email}) — no new admin created. ` +
        "Update SEED_ADMIN_EMAIL in .env.local if you changed the admin's email on the Users page."
    );
  } else if (!existing) {
    await users.insertOne({
      _id: new ObjectId(),
      email,
      name,
      role: "admin",
      passwordHash: await hashPassword(password),
      active: true,
      failedLogins: 0,
      lockedUntil: null,
      createdAt: new Date(),
      lastLoginAt: null,
    });
    console.log(`Created administrator ${name} <${email}>.`);
  } else if (reset) {
    await users.updateOne(
      { _id: existing._id },
      { $set: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, active: true } }
    );
    console.log(`Reset password for ${existing.name} <${email}>.`);
  } else {
    console.log(`Administrator ${existing.name} <${email}> already exists — left unchanged.`);
  }

  if (process.argv.includes("--remove-sample-data")) {
    const removed = await clearSampleData(db);
    console.log(
      `Removed sample audit data: ${removed.auditRuns} audit runs, ${removed.anomalies} findings, ` +
        `${removed.accessEvents} door events, ${removed.reservations} reservations, ${removed.notes} notes. ` +
        "Real uploads, users and settings kept."
    );
  } else if (process.argv.includes("--sample-data") || process.argv.includes("--reset-sample-data")) {
    if (process.argv.includes("--reset-sample-data")) {
      await clearSampleData(db);
      console.log("Cleared sample audit data (real uploads, users and settings kept).");
    }
    if (await hasSampleData(db)) {
      console.log("Sample audit data already loaded — use --reset-sample-data to reload.");
    } else {
      const counts = await loadSampleData(db);
      console.log(
        `Loaded sample audit: ${counts.anomalies} findings, ${counts.accessEvents} door events, ` +
          `${counts.reservations} reservations, ${counts.auditRuns} audit runs, ${counts.notes} notes.`
      );
    }
  }

  const count = await users.countDocuments();
  console.log(`Database "${db.databaseName}" ready · ${count} user(s).`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(disconnect);
