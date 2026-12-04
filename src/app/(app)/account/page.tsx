import { ChangePasswordForm } from "@/components/account/change-password-form";
import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { Panel } from "@/components/shared/panel";
import { roleLabels } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { MIN_PASSWORD_LENGTH } from "@/server/password";

export default async function AccountPage() {
  const user = await requireUser("/account");

  return (
    <>
      <AppHeader title="Account" breadcrumbs={[{ label: "Account" }]} />
      <PageBody>
        <div className="space-y-4.5">
          <Panel className="max-w-130 p-5">
            <h2 className="text-ink text-[17px] font-bold">{user.name}</h2>
            <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-2 text-[13.5px]">
              <dt className="text-subtle">Email</dt>
              <dd className="text-ink">{user.email}</dd>
              <dt className="text-subtle">Role</dt>
              <dd className="text-ink">{roleLabels[user.role]}</dd>
            </dl>
            <p className="text-subtle mt-3 text-[12.5px]">To change your name, email or role, ask an administrator (Users page).</p>
          </Panel>
          <ChangePasswordForm minLength={MIN_PASSWORD_LENGTH} mustChange={user.mustChangePassword === true} />
        </div>
      </PageBody>
    </>
  );
}
