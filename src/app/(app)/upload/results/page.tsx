import { AnalysisStats } from "@/components/analysis/analysis-stats";
import { ExecutiveSummaryCard } from "@/components/analysis/executive-summary-card";
import { FindingsList } from "@/components/analysis/findings-list";
import { RiskDistributionCard } from "@/components/analysis/risk-distribution-card";
import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { getCurrentAudit, listAnomalies } from "@/server/repo";

const num = (s?: string) => Number((s ?? "").replace(/[^\d.]/g, "")) || 0;

export default async function AnalysisResultsPage() {
  const [user, current] = await Promise.all([requireUser(), getCurrentAudit()]);
  const header = (
    <AppHeader
      title="AI Analysis Results"
      breadcrumbs={[{ label: "Upload & Analyze", href: "/upload" }, { label: "AI Analysis Results" }]}
    />
  );
  if (!current) {
    return (
      <>
        {header}
        <PageBody>
          <NoAuditYet />
        </PageBody>
      </>
    );
  }

  const anomalies = await listAnomalies(current.run.id);
  const { stats, summary } = current.metrics;
  const statValue = (label: string) => stats.find((s) => s.label === label)?.value;
  const normal = num(statValue("Normal activities"));
  const total = num(statValue("Total records analyzed"));

  return (
    <>
      {header}
      <PageBody>
        <div className="space-y-[18px]">
          <AnalysisStats stats={stats} />

          <div className="grid gap-[18px] xl:grid-cols-2">
            <ExecutiveSummaryCard
              text={summary.text}
              auditId={current.run.id}
              confidence={summary.confidence}
            />
            <div className="self-start">
              <RiskDistributionCard
                findings={anomalies}
                normal={{
                  events: normal,
                  share: total ? `${((normal / total) * 100).toFixed(1)}% of events` : "",
                }}
              />
            </div>
          </div>

          <FindingsList
            initialFindings={anomalies}
            canReview={can(user.role, "findings:review")}
          />
        </div>
      </PageBody>
    </>
  );
}
