import { ShieldAlert } from "lucide-react";

import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { Panel } from "@/components/shared/panel";
import { SettingsView } from "@/components/settings/settings-view";
import { can, roleLabels } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { getSettings, latestTrail } from "@/server/repo";

export default async function SettingsPage() {
  const user = await requireUser("/settings");

  return (
    <>
      <AppHeader title="Settings" breadcrumbs={[{ label: "Settings" }]} />
      <PageBody>
        {can(user.role, "settings:manage") ? (
          <SettingsView
            initial={await getSettings()}
            lastSaved={await latestTrail("settings", "hotel")}
          />
        ) : (
          <Panel className="flex max-w-[560px] items-start gap-3 p-5">
            <ShieldAlert className="text-risk-medium-text mt-0.5 size-5 shrink-0" />
            <div>
              <h2 className="text-ink text-[16px] font-bold">Administrators only</h2>
              <p className="text-ink-soft mt-1 text-[13.5px]">
                You’re signed in as {roleLabels[user.role]}. Ask an administrator to change hotel
                configuration, audit rules or AI settings.
              </p>
            </div>
          </Panel>
        )}
      </PageBody>
    </>
  );
}
