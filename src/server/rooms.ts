import "server-only";

import { daysBetween } from "@/lib/date-filter";
import { allRoomIds, buildRoomSummary } from "@/lib/rooms";
import type { AccessLogEntry } from "@/lib/types";
import { collections } from "./db";
import { getCurrentAudit, getSettings, listAnomalies, listReservations, listRoomEvents } from "./repo";

async function context() {
  const [current, settings] = await Promise.all([getCurrentAudit(), getSettings()]);
  if (!current) return null;
  // Last 7 analysed days for the per-room activity chart.
  const days = daysBetween(current.period.from, current.period.to).slice(-7);
  return { id: current.run.id, context: { days, community: settings.hotelName } };
}

/**
 * Every room of the current audit, for lists (Room Monitoring, search, reports).
 * Door events are read with only the fields a summary needs and are not sent on:
 * each summary carries its event count, not the events (a year is ~50,000 rows).
 */
export async function getAllRoomSummaries() {
  const ctx = await context();
  if (!ctx) return null;
  const { accessEvents } = await collections();
  const [events, reservations, anomalies] = await Promise.all([
    accessEvents
      .find(
        { auditId: ctx.id },
        { projection: { room: 1, floor: 1, openTime: 1, cardType: 1, holder: 1, audit: 1, building: 1, community: 1 } }
      )
      .toArray(),
    listReservations(ctx.id),
    listAnomalies(ctx.id),
  ]);
  const byRoom = new Map<string, AccessLogEntry[]>();
  for (const { _id, ...e } of events) {
    const list = byRoom.get(e.room) ?? [];
    list.push({ ...(e as unknown as AccessLogEntry), id: _id });
    byRoom.set(e.room, list);
  }
  return allRoomIds(events as unknown as AccessLogEntry[], reservations, anomalies).map((room) => {
    const summary = buildRoomSummary(room, byRoom.get(room) ?? [], reservations, anomalies, ctx.context);
    // Lists show counts and the latest stay; the full events, findings and stays stay on the server.
    return { ...summary, events: [], anomalies: [], reservations: summary.reservations.slice(0, 1) };
  });
}

/** One room with its full door history, for its own page. */
export async function getRoomSummary(room: string) {
  const ctx = await context();
  if (!ctx) return null;
  const [logs, reservations, anomalies] = await Promise.all([
    listRoomEvents(ctx.id, room),
    listReservations(ctx.id),
    listAnomalies(ctx.id),
  ]);
  const known = logs.length || reservations.some((r) => r.rooms.includes(room)) || anomalies.some((a) => a.room === room);
  if (!known) return undefined;
  return buildRoomSummary(room, logs, reservations, anomalies, ctx.context);
}
