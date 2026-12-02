import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth/login-form";
import { BrandMark } from "@/components/layout/brand-mark";
import { getSessionUser } from "@/server/auth";

export const metadata: Metadata = { title: "Sign in · Hotel Access Audit" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    // Database unreachable — still show the form; the action reports the error.
  }
  if (user) redirect("/");

  return (
    <main className="bg-page flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="bg-nav flex items-center gap-3 rounded-t-xl px-6 py-5">
          <BrandMark />
          <div>
            <p className="text-[14px] leading-tight font-bold tracking-[0.02em] text-white">
              HOTEL ACCESS AUDIT
            </p>
            <p className="text-nav-muted text-[11.5px]">AI door access auditing</p>
          </div>
        </div>
        <div className="border-hairline rounded-b-xl border border-t-0 bg-white px-6 pt-6 pb-7">
          <h1 className="text-ink text-[22px] font-bold">Sign in</h1>
          <p className="text-ink-soft mt-1 text-[13.5px]">Use your hotel account to continue.</p>
          <LoginForm next={next ?? "/"} />
        </div>
        <p className="text-subtle mt-4 text-center text-[12px]">
          Sign-ins are logged. Contact your administrator if you can’t access your account.
        </p>
      </div>
    </main>
  );
}
