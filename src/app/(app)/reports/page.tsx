import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { ReportsView } from "@/components/reports/reports-view";
import { can, shortName } from "@/lib/auth/roles";
import type { ReportSource } from "@/lib/report/report-model";
import { requireUser } from "@/server/auth";
import {
  getCurrentAudit,
  getSettings,
  listAnomalies,
  listExports,
  listNotes,
  listReservations,
} from "@/server/repo";
import { getAllRoomSummaries } from "@/server/rooms";

export default async function ReportsPage() {
  const [user, current, settings] = await Promise.all([
    requireUser(),
    getCurrentAudit(),
    getSettings(),
  ]);
  const header = <AppHeader title="Reports & Downloads" breadcrumbs={[{ label: "Reports & Downloads" }]} />;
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

  const id = current.run.id;
  const [anomalies, reservations, rooms, exports] = await Promise.all([
    listAnomalies(id),
    listReservations(id),
    getAllRoomSummaries(),
    listExports(),
  ]);
  const notes = await listNotes(anomalies.map((a) => a.id));

  const source: ReportSource = {
    hotelName: settings.hotelName,
    property: settings.property,
    auditId: id,
    period: current.metrics.period,
    auditRunAt: current.run.uploadedAt,
    stats: current.metrics.stats,
    summary: current.metrics.summary.text,
    confidence: current.metrics.summary.confidence,
    anomalies,
    // Door events are loaded when a report is generated (see loadReportLogs).
    logs: [],
    reservations,
    rooms: rooms ?? [],
    notes,
  };

  return (
    <>
      {header}
      <PageBody>
        <ReportsView
          source={source}
          initialExports={exports}
          userShortName={shortName(user.name)}
          canExport={can(user.role, "reports:export")}
        />
      </PageBody>
    </>
  );
}
