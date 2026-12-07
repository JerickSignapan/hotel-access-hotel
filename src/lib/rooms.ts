import type {
  AccessLogEntry,
  Anomaly,
  CardType,
  Reservation,
  ReservationStatus,
} from "@/lib/types";
import { shortDay } from "@/lib/date-filter";

export interface RoomSummary {
  room: string;
  floor: number;
  building: string;
  community: string;
  reservations: Reservation[];
  currentGuest: string | null;
  /** Newest first. Empty in room lists (only the count is sent); filled on a room's page. */
  events: AccessLogEntry[];
  eventCount: number;
  perDay: { label: string; count: number }[];
  flaggedCount: number;
  cardTypes: CardType[];
  holders: string[];
  /** Empty in room lists (only the counts are sent); filled on a room's page. */
  anomalies: Anomaly[];
  anomalyCount: number;
  openAnomalies: number;
  hasAlert: boolean;
}

const CARD_ORDER: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];

export function allRoomIds(
  logs: AccessLogEntry[],
  reservations: Reservation[],
  anomalies: Anomaly[]
) {
  const ids = new Set<string>();
  logs.forEach((l) => ids.add(l.room));
  reservations.forEach((r) => r.rooms.forEach((room) => ids.add(room)));
  anomalies.forEach((a) => ids.add(a.room));
  return [...ids].sort((a, b) => Number(a) - Number(b));
}

export function buildRoomSummary(
  room: string,
  logs: AccessLogEntry[],
  reservations: Reservation[],
  anomalies: Anomaly[],
  /** Days shown in the access-frequency chart ("YYYY-MM-DD"); community fallback. */
  context: { days: string[]; community: string }
): RoomSummary {
  const events = logs
    .filter((l) => l.room === room)
    .sort((a, b) => b.openTime.localeCompare(a.openTime));
  const roomReservations = reservations
    .filter((r) => r.rooms.includes(room))
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
  const roomAnomalies = anomalies.filter((a) => a.room === room);
  const openAnomalies = roomAnomalies.filter(
    (a) => a.status === "new" || a.status === "under-review"
  ).length;

  return {
    room,
    floor: Math.floor(Number(room) / 100),
    building: events[0]?.building ?? "",
    community: events[0]?.community || context.community,
    reservations: roomReservations,
    currentGuest: roomReservations.find((r) => r.status === "Checked In")?.guest ?? null,
    events,
    eventCount: events.length,
    perDay: context.days.map((day) => ({
      label: shortDay(day),
      count: events.filter((e) => e.openTime.startsWith(day)).length,
    })),
    flaggedCount: events.filter((e) => e.audit === "flagged").length,
    cardTypes: CARD_ORDER.filter((t) => events.some((e) => e.cardType === t)),
    holders: [...new Set([...events].reverse().map((e) => e.holder))],
    anomalies: roomAnomalies,
    anomalyCount: roomAnomalies.length,
    openAnomalies,
    hasAlert: openAnomalies > 0,
  };
}

export const reservationStatusText: Record<ReservationStatus, string> = {
  "Checked In": "text-teal",
  "Checked Out": "text-[#1e3a6e]",
  Reserved: "text-violet",
  Cancelled: "text-subtle",
  "No Show": "text-risk-medium-text",
};
