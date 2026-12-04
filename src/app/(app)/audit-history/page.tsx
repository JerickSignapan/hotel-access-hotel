import { AuditHistoryTable } from "@/components/audit-history/audit-history-table";
import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { listAuditRuns } from "@/server/repo";

export default async function AuditHistoryPage() {
  const [user, { runs, withResults }] = await Promise.all([requireUser(), listAuditRuns()]);
  // Only runs with stored findings can open the results page.
  const resultLinks = Object.fromEntries(withResults.map((id) => [id, `/upload/results?audit=${encodeURIComponent(id)}`]));

  return (
    <>
      <AppHeader title="Audit History" breadcrumbs={[{ label: "Audit History" }]} />
      <PageBody>
        <AuditHistoryTable
          runs={runs}
          resultLinks={resultLinks}
          canAnalyse={can(user.role, "audits:upload")}
          isAdmin={can(user.role, "settings:manage")}
        />
      </PageBody>
    </>
  );
}
