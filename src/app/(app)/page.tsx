import { Suspense } from "react";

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
import {
  filterDashboardAnomalies,
  filterDashboardEvents,
  filteredDashboard,
  isFiltered,
  parseDashboardFilter,
} from "@/lib/dashboard-query";
import { floorsOf, spanLabel } from "@/lib/date-filter";
import { toAuditRules } from "@/lib/settings";
import type { AnomalyCategory } from "@/lib/types";
import { getCurrentAudit, getSettings, listAccessEvents, listAnomalies } from "@/server/repo";
import { getAllRoomSummaries } from "@/server/rooms";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [current, settings, sp] = await Promise.all([getCurrentAudit(), getSettings(), searchParams]);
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

  const filter = parseDashboardFilter(sp);
  const filtered = isFiltered(filter);
  const [allAnomalies, rooms, events] = await Promise.all([
    listAnomalies(current.run.id),
    getAllRoomSummaries(),
    filtered ? listAccessEvents(current.run.id) : Promise.resolve([]),
  ]);
  const anomalies = filterDashboardAnomalies(allAnomalies, filter);
  // Unfiltered: the analysis' stored metrics (with "vs last audit"); filtered: recomputed.
  const view = filtered
    ? filteredDashboard(filterDashboardEvents(events, filter), anomalies, current.period, current.metrics.kpis)
    : current.metrics;
  const { hourlyByDay, kpis, roomRisk } = view;
  const days = Object.keys(hourlyByDay);
  const hourlyCombined = Array.from({ length: 24 }, (_, h) =>
    days.reduce((sum, d) => sum + hourlyByDay[d][h], 0)
  );
  const first = days[0] ?? "";
  const last = days[days.length - 1] ?? "";
  const sameMonth = first.split(" ")[0] === last.split(" ")[0];
  const segments = (Object.keys(anomalyCategoryColors) as AnomalyCategory[]).map((category) => ({
    label: category,
    value: anomalies.filter((a) => a.category === category).length,
    color: anomalyCategoryColors[category],
  }));

  return (
    <>
      {header}
      <PageBody>
        <div className="space-y-4.5">
          <Suspense>
            <DashboardFilters
              period={spanLabel(current.period.from, current.period.to)}
              floors={floorsOf(rooms ?? [])}
              rooms={(rooms ?? []).map((r) => ({ room: r.room, floor: r.floor }))}
            />
          </Suspense>
          <KpiGrid kpis={kpis} />

          <div className="grid gap-4.5 xl:grid-cols-2">
            <ActivityTimelineCard byDay={hourlyByDay} year={Number(current.period.to.slice(0, 4))} />
            <AnomalyDistributionCard segments={segments} />
            <RoomRiskCard rooms={roomRisk} />
            <HourlyActivityCard
              data={hourlyCombined}
              rangeLabel={first === last ? first : `${first}–${sameMonth ? last.replace(/^\w+ /, "") : last}`}
              unusualHours={toAuditRules(settings).unusualHours}
            />
          </div>

          <RecentAnomaliesTable anomalies={anomalies.slice(0, 6)} />
        </div>
      </PageBody>
    </>
  );
}
