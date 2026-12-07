import { addDays, toMinutes } from "@/lib/time";
import type { AccessLogEntry, Anomaly, Reservation, ReservationStatus } from "@/lib/types";

export interface ReservationDetail {
  /** Door events for the reservation's rooms, newest first. */
  events: AccessLogEntry[];
  anomalies: Anomaly[];
}

/** How long after checkout door events are still shown as "matching". */
const AFTER_CHECKOUT_DAYS = 1;

/**
 * Door events for the reservation's rooms during the stay (plus a day after
 * checkout, to surface post-checkout use) and any evidence for anomalies
 * linked to the reservation.
 */
export function buildReservationDetail(
  r: Reservation,
  logs: AccessLogEntry[],
  anomalies: Anomaly[]
): ReservationDetail {
  const related = anomalies.filter((a) => a.reservationId === r.id);
  const relatedIds = new Set(related.map((a) => a.id));
  const from = toMinutes(r.checkIn);
  const to = addDays(toMinutes(r.checkOut), AFTER_CHECKOUT_DAYS);

  const events = logs
    .filter((l) => {
      if (!r.rooms.includes(l.room)) return false;
      if (l.anomalyId && relatedIds.has(l.anomalyId)) return true;
      const t = toMinutes(l.openTime);
      return t >= from && t <= to;
    })
    .sort((a, b) => b.openTime.localeCompare(a.openTime));

  return { events, anomalies: related };
}

export function filterReservations(
  list: Reservation[],
  search: string,
  status: "all" | ReservationStatus
) {
  const q = search.trim().toLowerCase();
  return list.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      (r.number ?? "").toLowerCase().includes(q) ||
      r.guest.toLowerCase().includes(q) ||
      r.rooms.some((room) => room.includes(q))
    );
  });
}

export const reservationStatuses: ReservationStatus[] = [
  "Checked In",
  "Checked Out",
  "Reserved",
  "Cancelled",
];
