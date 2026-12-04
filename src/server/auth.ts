import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { SESSION_COOKIE, SESSION_TTL_HOURS } from "@/lib/auth/constants";
import { can, initialsOf, type Permission, type SessionUser } from "@/lib/auth/roles";
import { collections } from "./db";
import type { UserDoc } from "./mongo";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function toSessionUser(u: UserDoc): SessionUser {
  return {
    id: u._id.toHexString(),
    name: u.name,
    email: u.email,
    role: u.role,
    initials: initialsOf(u.name),
    mustChangePassword: u.mustChangePassword === true,
  };
}

export async function createSession(user: UserDoc) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_HOURS * 3600_000);
  const { sessions } = await collections();
  const userAgent = (await headers()).get("user-agent");

  await sessions.insertOne({
    _id: new ObjectId(),
    tokenHash: hashToken(token),
    userId: user._id,
    createdAt: now,
    expiresAt,
    userAgent: userAgent?.slice(0, 200) ?? null,
  });

  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

/** The signed-in user for this request, or null. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const { sessions, users } = await collections();
  const session = await sessions.findOne({
    tokenHash: hashToken(token),
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await users.findOne({ _id: session.userId, active: true });
  return user ? toSessionUser(user) : null;
});

/** Use in server components/actions: redirects to /login when signed out. */
export async function requireUser(next?: string) {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

/** For server actions: throws when the user lacks a permission. */
export async function requirePermission(permission: Permission) {
  const user = await requireUser();
  if (!can(user.role, permission)) throw new Error("You don't have permission to do that.");
  return user;
}

/** Sign the user out everywhere, except (optionally) the current browser. */
export async function revokeSessions(userId: ObjectId, keepCurrent: boolean) {
  const { sessions } = await collections();
  const token = keepCurrent ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  await sessions.deleteMany(token ? { userId, tokenHash: { $ne: hashToken(token) } } : { userId });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const { sessions } = await collections();
    await sessions.deleteOne({ tokenHash: hashToken(token) });
  }
  store.delete(SESSION_COOKIE);
}
