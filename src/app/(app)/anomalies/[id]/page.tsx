import { notFound } from "next/navigation";

import { InvestigationView } from "@/components/investigation/investigation-view";
import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { can } from "@/lib/auth/roles";
import { formatLongDateTime } from "@/lib/format";
import { buildInvestigation, recommendationBullets } from "@/lib/investigation";
import { requireUser } from "@/server/auth";
import {
  getAnomaly,
  getAnomalyAuditRun,
  getReservation,
  getSettings,
  latestTrail,
  listInvestigators,
  listNotes,
  listRoomEvents,
} from "@/server/repo";

export default async function InvestigationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[A-Z0-9-]{3,40}$/.test(id)) notFound();
  const user = await requireUser();
  const anomaly = await getAnomaly(id);
  if (!anomaly) notFound();

  const run = await getAnomalyAuditRun(id);
  const [reservation, events, notes, investigators, lastChange, settings] = await Promise.all([
    getReservation(anomaly.reservationId),
    run ? listRoomEvents(run.id, anomaly.room) : Promise.resolve([]),
    listNotes([id]),
    listInvestigators(),
    latestTrail("anomaly", id),
    getSettings(),
  ]);
  const investigation = buildInvestigation(anomaly, events, reservation, settings.graceMinutes);

  return (
    <>
      <AppHeader
        title="Investigation"
        breadcrumbs={[{ label: "Anomaly Reports", href: "/anomalies" }, { label: anomaly.id }]}
      />
      <PageBody>
        <InvestigationView
          anomaly={anomaly}
          reservation={reservation}
          investigation={investigation}
          recommendations={recommendationBullets(anomaly)}
          initialNotes={notes}
          investigators={investigators}
          initialLastChange={lastChange}
          canReview={can(user.role, "findings:review")}
          canWriteNotes={can(user.role, "notes:write")}
          detectedAt={run ? formatLongDateTime(run.uploadedAt) : "—"}
          graceMinutes={settings.graceMinutes}
        />
      </PageBody>
    </>
  );
}
