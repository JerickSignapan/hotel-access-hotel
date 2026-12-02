import { AccessLogsView } from "@/components/access-logs/access-logs-view";
import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { getCurrentAudit, listAccessEvents } from "@/server/repo";

export default async function AccessLogsPage() {
  const current = await getCurrentAudit();
  const logs = current ? await listAccessEvents(current.run.id) : [];

  return (
    <>
      <AppHeader title="Access Logs" breadcrumbs={[{ label: "Access Logs" }]} />
      <PageBody>
        {current ? (
          <AccessLogsView logs={logs} fullReportRows={current.run.result?.records ?? logs.length} />
        ) : (
          <NoAuditYet />
        )}
      </PageBody>
    </>
  );
}
