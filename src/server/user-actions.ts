"use server";

import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";

import { isRole, roleLabels, type Role, type SessionUser } from "@/lib/auth/roles";
import type { ActionResult } from "./actions";
import { requirePermission, requireUser, revokeSessions } from "./auth";
import { collections } from "./db";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./password";

const EMAIL = /^[^@\s]{1,64}@[^@\s]{1,190}$/;
const MAX_NAME = 80;

async function admin(): Promise<SessionUser | string> {
  try {
    return await requirePermission("users:manage");
  } catch {
    return "Only administrators can manage users.";
  }
}

function parseId(id: unknown) {
  return typeof id === "string" && ObjectId.isValid(id) ? new ObjectId(id) : null;
}

function tempPassword() {
  return randomBytes(12).toString("base64url"); // 16 characters
}

async function trail(by: SessionUser, userId: ObjectId, text: string) {
  const { auditTrail } = await collections();
  await auditTrail.insertOne({
    _id: new ObjectId(),
    entity: "user",
    entityId: userId.toHexString(),
    text,
    userId: by.id,
    userName: by.name,
    at: new Date(),
  });
}

/** True if removing admin rights from `userId` would leave no active administrator. */
async function isLastAdmin(userId: ObjectId) {
  const { users } = await collections();
  const others = await users.countDocuments({ role: "admin", active: true, _id: { $ne: userId } });
  return others === 0;
}

function cleanInput(input: { name?: unknown; email?: unknown; role?: unknown }) {
  const name = typeof input.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  if (!name || name.length > MAX_NAME) return { error: `Enter a name (up to ${MAX_NAME} characters).` };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (!isRole(input.role)) return { error: "Choose a role." };
  return { name, email, role: input.role as Role };
}

/* ---------- Administrator actions ---------- */

export async function createUser(input: {
  name: string;
  email: string;
  role: Role;
}): Promise<ActionResult<{ id: string; tempPassword: string }>> {
  const me = await admin();
  if (typeof me === "string") return { ok: false, error: me };
  const clean = cleanInput(input);
  if ("error" in clean) return { ok: false, error: clean.error! };

  const { users } = await collections();
  if (await users.findOne({ email: clean.email })) return { ok: false, error: "A user with that email already exists." };

  const password = tempPassword();
  const _id = new ObjectId();
  await users.insertOne({
    _id,
    ...clean,
    passwordHash: await hashPassword(password),
    active: true,
    failedLogins: 0,
    lockedUntil: null,
    createdAt: new Date(),
    lastLoginAt: null,
    mustChangePassword: true,
  });
  await trail(me, _id, `User created as ${roleLabels[clean.role]}`);
  revalidatePath("/users");
  return { ok: true, data: { id: _id.toHexString(), tempPassword: password } };
}

export async function updateUser(
  id: string,
  input: { name: string; email: string; role: Role }
): Promise<ActionResult> {
  const me = await admin();
  if (typeof me === "string") return { ok: false, error: me };
  const _id = parseId(id);
  if (!_id) return { ok: false, error: "Unknown user." };
  const clean = cleanInput(input);
  if ("error" in clean) return { ok: false, error: clean.error! };

  const { users } = await collections();
  const user = await users.findOne({ _id });
  if (!user) return { ok: false, error: "Unknown user." };
  if (await users.findOne({ email: clean.email, _id: { $ne: _id } })) {
    return { ok: false, error: "Another user already has that email." };
  }
  if (user.role === "admin" && clean.role !== "admin") {
    if (id === me.id) return { ok: false, error: "You can’t remove your own administrator role." };
    if (user.active && (await isLastAdmin(_id))) return { ok: false, error: "At least one active administrator is required." };
  }

  await users.updateOne({ _id }, { $set: clean });
  const changes = [
    user.name !== clean.name && "name",
    user.email !== clean.email && "email",
    user.role !== clean.role && `role → ${roleLabels[clean.role]}`,
  ].filter(Boolean);
  if (changes.length) await trail(me, _id, `User updated: ${changes.join(", ")}`);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function resetUserPassword(id: string): Promise<ActionResult<{ tempPassword: string }>> {
  const me = await admin();
  if (typeof me === "string") return { ok: false, error: me };
  const _id = parseId(id);
  if (!_id) return { ok: false, error: "Unknown user." };
  if (id === me.id) return { ok: false, error: "Change your own password on the Account page." };

  const { users } = await collections();
  const password = tempPassword();
  const res = await users.updateOne(
    { _id },
    { $set: { passwordHash: await hashPassword(password), mustChangePassword: true, failedLogins: 0, lockedUntil: null } }
  );
  if (!res.matchedCount) return { ok: false, error: "Unknown user." };
  await revokeSessions(_id, false);
  await trail(me, _id, "Password reset by administrator");
  revalidatePath("/users");
  return { ok: true, data: { tempPassword: password } };
}

export async function setUserActive(id: string, active: boolean): Promise<ActionResult> {
  const me = await admin();
  if (typeof me === "string") return { ok: false, error: me };
  const _id = parseId(id);
  if (!_id) return { ok: false, error: "Unknown user." };
  if (id === me.id && !active) return { ok: false, error: "You can’t disable your own account." };

  const { users } = await collections();
  const user = await users.findOne({ _id });
  if (!user) return { ok: false, error: "Unknown user." };
  if (!active && user.role === "admin" && (await isLastAdmin(_id))) {
    return { ok: false, error: "At least one active administrator is required." };
  }
  await users.updateOne({ _id }, { $set: active ? { active, failedLogins: 0, lockedUntil: null } : { active } });
  if (!active) await revokeSessions(_id, false);
  await trail(me, _id, active ? "Account enabled" : "Account disabled");
  revalidatePath("/users");
  return { ok: true, data: undefined };
}

/* ---------- Own account ---------- */

export async function changeOwnPassword(input: {
  current: string;
  next: string;
}): Promise<ActionResult> {
  const me = await requireUser();
  const current = typeof input.current === "string" ? input.current : "";
  const next = typeof input.next === "string" ? input.next : "";
  if (next.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, error: `Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.` };
  }
  if (next.length > 200) return { ok: false, error: "That password is too long." };
  if (next === current) return { ok: false, error: "The new password must be different from the current one." };

  const { users } = await collections();
  const _id = new ObjectId(me.id);
  const user = await users.findOne({ _id });
  if (!user || !(await verifyPassword(current, user.passwordHash))) {
    return { ok: false, error: "Your current password is incorrect." };
  }
  await users.updateOne({ _id }, { $set: { passwordHash: await hashPassword(next) }, $unset: { mustChangePassword: "" } });
  // Other browsers signed in as this user must sign in again.
  await revokeSessions(_id, true);
  await trail(me, _id, "Password changed");
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

