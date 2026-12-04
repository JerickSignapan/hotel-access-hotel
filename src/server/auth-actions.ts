"use server";

import { redirect } from "next/navigation";

import { LOCKOUT_MINUTES, MAX_FAILED_LOGINS } from "@/lib/auth/constants";
import { createSession, destroySession } from "./auth";
import { collections } from "./db";
import { dummyHash, verifyPassword } from "./password";

export interface LoginState {
  error: string | null;
  email: string;
}

/** Only allow redirects back into this app (no "//evil.com"). */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/";
}

const GENERIC_ERROR = "Email or password is incorrect.";

export async function loginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  let users;
  try {
    ({ users } = await collections());
  } catch (err) {
    console.error("[login] database unavailable", err);
    return { error: "Can't reach the database. Check that MongoDB is running.", email };
  }

  const user = await users.findOne({ email });

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    const minutes = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: `Too many failed attempts. Try again in ${minutes} min.`, email };
  }

  // Always run a bcrypt compare so unknown emails take as long as wrong passwords.
  const ok = await verifyPassword(password, user?.passwordHash ?? (await dummyHash()));

  if (!user || !user.active || !ok) {
    if (user) {
      const failed = (user.failedLogins ?? 0) + 1;
      await users.updateOne(
        { _id: user._id },
        {
          $set: {
            failedLogins: failed >= MAX_FAILED_LOGINS ? 0 : failed,
            lockedUntil:
              failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCKOUT_MINUTES * 60000) : null,
          },
        }
      );
    }
    return { error: GENERIC_ERROR, email };
  }

  await users.updateOne(
    { _id: user._id },
    { $set: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() } }
  );
  await createSession(user);
  // A temporary password from an administrator must be replaced first.
  redirect(user.mustChangePassword ? "/account" : safeNext(form.get("next")));
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
