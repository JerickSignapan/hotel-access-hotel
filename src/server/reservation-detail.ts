import "server-only";

import type { ReservationDetail } from "@/lib/reservation-query";
import { buildReservationDetail } from "@/lib/reservation-query";
import { addDays, toMinutes } from "@/lib/time";
import { collections } from "./db";
import { listAnomalies } from "./repo";

/** One reservation's door activity (no permission check — callers check). */
export async function loadReservationDetail(auditId: string, reservationId: string): Promise<ReservationDetail | null> {
  const { reservations, accessEvents } = await collections();
  const doc = await reservations.findOne({ _id: reservationId, auditId });
  if (!doc) return null;
  const { _id, auditId: _a, seq: _s, ...rest } = doc;
  const reservation = { ...rest, id: _id };
  const anomalies = (await listAnomalies(auditId)).filter((a) => a.reservationId === _id);
  // The stay plus a day after checkout, and any event that is evidence for its findings.
  const until = new Date(addDays(toMinutes(reservation.checkOut), 1) * 60000).toISOString().slice(0, 19);
  const events = await accessEvents
    .find({
      auditId,
      room: { $in: reservation.rooms },
      $or: [
        { openTime: { $gte: reservation.checkIn.slice(0, 10), $lte: until } },
        { anomalyId: { $in: anomalies.map((a) => a.id) } },
      ],
    })
    .toArray();
  return buildReservationDetail(
    reservation,
    events.map(({ _id: id, auditId: _x, ...e }) => ({ ...e, id })),
    anomalies
  );
}
