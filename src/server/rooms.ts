import "server-only";

import { allRoomIds, buildRoomSummary } from "@/lib/rooms";
import { getCurrentAudit, listAccessEvents, listAnomalies, listReservations } from "./repo";

/** Logs, reservations and findings of the current audit, for room views. */
async function roomSources() {
  const current = await getCurrentAudit();
  if (!current) return null;
  const id = current.run.id;
  const [logs, reservations, anomalies] = await Promise.all([
    listAccessEvents(id),
    listReservations(id),
    listAnomalies(id),
  ]);
  return { logs, reservations, anomalies };
}

export async function getAllRoomSummaries() {
  const src = await roomSources();
  if (!src) return null;
  return allRoomIds(src.logs, src.reservations, src.anomalies).map((room) =>
    buildRoomSummary(room, src.logs, src.reservations, src.anomalies)
  );
}

export async function getRoomSummary(room: string) {
  const src = await roomSources();
  if (!src) return null;
  if (!allRoomIds(src.logs, src.reservations, src.anomalies).includes(room)) return undefined;
  return buildRoomSummary(room, src.logs, src.reservations, src.anomalies);
}
