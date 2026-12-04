import "server-only";

import { daysBetween } from "@/lib/date-filter";
import { allRoomIds, buildRoomSummary } from "@/lib/rooms";
import { getCurrentAudit, getSettings, listAccessEvents, listAnomalies, listReservations } from "./repo";

/** Logs, reservations and findings of the current audit, for room views. */
async function roomSources() {
  const [current, settings] = await Promise.all([getCurrentAudit(), getSettings()]);
  if (!current) return null;
  const id = current.run.id;
  const [logs, reservations, anomalies] = await Promise.all([
    listAccessEvents(id),
    listReservations(id),
    listAnomalies(id),
  ]);
  // Last 7 analysed days for the per-room activity chart.
  const days = daysBetween(current.period.from, current.period.to).slice(-7);
  return { logs, reservations, anomalies, context: { days, community: settings.hotelName } };
}

export async function getAllRoomSummaries() {
  const src = await roomSources();
  if (!src) return null;
  return allRoomIds(src.logs, src.reservations, src.anomalies).map((room) =>
    buildRoomSummary(room, src.logs, src.reservations, src.anomalies, src.context)
  );
}

export async function getRoomSummary(room: string) {
  const src = await roomSources();
  if (!src) return null;
  if (!allRoomIds(src.logs, src.reservations, src.anomalies).includes(room)) return undefined;
  return buildRoomSummary(room, src.logs, src.reservations, src.anomalies, src.context);
}
