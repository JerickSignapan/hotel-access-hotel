import { AnomalyReportsView } from "@/components/anomalies/anomaly-reports-view";
import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { getCurrentAudit, listAnomalies, listInvestigators } from "@/server/repo";

export default async function AnomalyReportsPage() {
  const [user, current] = await Promise.all([requireUser(), getCurrentAudit()]);
  const [anomalies, investigators] = current
    ? await Promise.all([listAnomalies(current.run.id), listInvestigators()])
    : [[], []];

  return (
    <>
      <AppHeader title="Anomaly Reports" breadcrumbs={[{ label: "Anomaly Reports" }]} />
      <PageBody>
        {current ? (
          <AnomalyReportsView
            initialAnomalies={anomalies}
            investigators={investigators}
            canReview={can(user.role, "findings:review")}
          />
        ) : (
          <NoAuditYet />
        )}
      </PageBody>
    </>
  );
}
