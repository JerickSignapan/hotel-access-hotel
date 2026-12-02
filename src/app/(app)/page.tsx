import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { ActivityTimelineCard } from "@/components/dashboard/activity-timeline-card";
import { AnomalyDistributionCard } from "@/components/dashboard/anomaly-distribution-card";
import { DashboardFilters } from "@/components/dashboard/dashboard-filters";
import { HourlyActivityCard } from "@/components/dashboard/hourly-activity-card";
import { KpiGrid } from "@/components/dashboard/kpi-cards";
import { RecentAnomaliesTable } from "@/components/dashboard/recent-anomalies-table";
import { RoomRiskCard } from "@/components/dashboard/room-risk-card";
import { anomalyCategoryColors } from "@/lib/mock-data/dashboard";
import { toAuditRules } from "@/lib/settings";
import type { AnomalyCategory } from "@/lib/types";
import { getCurrentAudit, getSettings, listAnomalies } from "@/server/repo";

export default async function DashboardPage() {
  const [current, settings] = await Promise.all([getCurrentAudit(), getSettings()]);
  const header = (
    <AppHeader title="Security Audit Dashboard" breadcrumbs={[{ label: "Security Audit Dashboard" }]} />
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
  const { hourlyByDay, kpis, roomRisk } = current.metrics;
  const days = Object.keys(hourlyByDay);
  const hourlyCombined = Array.from({ length: 24 }, (_, h) =>
    days.reduce((sum, d) => sum + hourlyByDay[d][h], 0)
  );
  const segments = (Object.keys(anomalyCategoryColors) as AnomalyCategory[]).map((category) => ({
    label: category,
    value: anomalies.filter((a) => a.category === category).length,
    color: anomalyCategoryColors[category],
  }));

  return (
    <>
      {header}
      <PageBody>
        <div className="space-y-[18px]">
          <DashboardFilters />
          <KpiGrid kpis={kpis} />

          <div className="grid gap-[18px] xl:grid-cols-2">
            <ActivityTimelineCard byDay={hourlyByDay} year={2026} />
            <AnomalyDistributionCard segments={segments} />
            <RoomRiskCard rooms={roomRisk} />
            <HourlyActivityCard
              data={hourlyCombined}
              rangeLabel={`${days[0]}–${days[days.length - 1].replace(/^\w+ /, "")}`}
              unusualHours={toAuditRules(settings).unusualHours}
            />
          </div>

          <RecentAnomaliesTable anomalies={anomalies.slice(0, 6)} />
        </div>
      </PageBody>
    </>
  );
}
