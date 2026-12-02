import { AuditHistoryTable } from "@/components/audit-history/audit-history-table";
import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { listAuditRuns } from "@/server/repo";

export default async function AuditHistoryPage() {
  const { runs, withResults } = await listAuditRuns();
  // Only runs with stored findings can open the results page.
  const resultLinks = Object.fromEntries(withResults.map((id) => [id, "/upload/results"]));

  return (
    <>
      <AppHeader title="Audit History" breadcrumbs={[{ label: "Audit History" }]} />
      <PageBody>
        <AuditHistoryTable runs={runs} resultLinks={resultLinks} />
      </PageBody>
    </>
  );
}
