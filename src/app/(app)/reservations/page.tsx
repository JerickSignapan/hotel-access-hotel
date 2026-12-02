import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { ReservationsView } from "@/components/reservations/reservations-view";
import { buildReservationDetail } from "@/lib/reservation-query";
import { getCurrentAudit, listAccessEvents, listAnomalies, listReservations } from "@/server/repo";

export default async function ReservationsPage() {
  const current = await getCurrentAudit();
  const header = <AppHeader title="Reservations" breadcrumbs={[{ label: "Reservations" }]} />;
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
  const [reservations, logs, anomalies] = await Promise.all([
    listReservations(id),
    listAccessEvents(id),
    listAnomalies(id),
  ]);
  const details = Object.fromEntries(
    reservations.map((r) => [r.id, buildReservationDetail(r, logs, anomalies)])
  );

  return (
    <>
      {header}
      <PageBody>
        <ReservationsView reservations={reservations} details={details} />
      </PageBody>
    </>
  );
}
