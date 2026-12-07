import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { ReservationsView } from "@/components/reservations/reservations-view";
import { listReservations, getCurrentAudit } from "@/server/repo";
import { loadReservationDetail } from "@/server/reservation-detail";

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
  const reservations = await listReservations(id);
  // Only the first stay's door activity is sent; others load when selected.
  const first = reservations[0];
  const firstDetail = first ? await loadReservationDetail(id, first.id) : null;

  return (
    <>
      {header}
      <PageBody>
        <ReservationsView
          reservations={reservations}
          initialDetail={first && firstDetail ? { id: first.id, detail: firstDetail } : null}
        />
      </PageBody>
    </>
  );
}
