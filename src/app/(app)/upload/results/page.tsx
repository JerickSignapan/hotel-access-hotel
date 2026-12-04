import Link from "next/link";

import { AnalysisStats } from "@/components/analysis/analysis-stats";
import { ExecutiveSummaryCard } from "@/components/analysis/executive-summary-card";
import { FindingsList } from "@/components/analysis/findings-list";
import { RiskDistributionCard } from "@/components/analysis/risk-distribution-card";
import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { getAuditById, getCurrentAudit, getSettings, listAnomalies } from "@/server/repo";

const num = (s?: string) => Number((s ?? "").replace(/[^\d.]/g, "")) || 0;

export default async function AnalysisResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ audit?: string }>;
}) {
  const { audit } = await searchParams;
  const [user, latest, settings] = await Promise.all([requireUser(), getCurrentAudit(), getSettings()]);
  // ?audit=AUD-2026-033 opens an older audit from Audit History.
  const current = audit && audit !== latest?.run.id ? await getAuditById(audit) : latest;
  const isLatest = current?.run.id === latest?.run.id;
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
        <div className="space-y-4.5">
          {!isLatest && (
            <p className="bg-info-soft text-info rounded-lg px-4 py-3 text-[13.5px] font-medium">
              Viewing older audit {current.run.id} ({current.metrics.period}). Dashboard, Access Logs and
              other pages show the latest audit.{" "}
              <Link href="/upload/results" className="font-semibold underline">
                Open the latest results
              </Link>
            </p>
          )}
          <AnalysisStats stats={stats} />

          <div className="grid gap-4.5 xl:grid-cols-2">
            <ExecutiveSummaryCard
              text={summary.text}
              auditId={current.run.id}
              confidence={summary.confidence}
              ai={current.run.ai}
              canRegenerate={can(user.role, "audits:upload")}
              showSource={settings.ai.showConfidence}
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
