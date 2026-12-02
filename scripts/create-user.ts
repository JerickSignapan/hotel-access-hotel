/**
 * Add a user (until there is a user-management page).
 *   npm run user:create -- --email j.ramos@bayviewgrand.local --name "J. Ramos" --role investigator
 * Roles: admin | investigator | viewer. A random temporary password is printed once.
 */
import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";

import { isRole, roleLabels } from "@/lib/auth/roles";
import { connect, disconnect, type UserDoc } from "@/server/mongo";
import { hashPassword } from "@/server/password";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const name = arg("name")?.trim();
  const role = arg("role") ?? "viewer";

  if (!email || !/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error("Pass a valid --email.");
  if (!name) throw new Error('Pass --name "Full Name".');
  if (!isRole(role)) throw new Error("--role must be admin, investigator or viewer.");

  const db = await connect();
  const users = db.collection<UserDoc>("users");
  if (await users.findOne({ email })) throw new Error(`A user with ${email} already exists.`);

  const tempPassword = randomBytes(12).toString("base64url");
  await users.insertOne({
    _id: new ObjectId(),
    email,
    name,
    role,
    passwordHash: await hashPassword(tempPassword),
    active: true,
    failedLogins: 0,
    lockedUntil: null,
    createdAt: new Date(),
    lastLoginAt: null,
  });

  console.log(`Created ${roleLabels[role]} ${name} <${email}>.`);
  console.log(`Temporary password (shown once): ${tempPassword}`);
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(disconnect);
