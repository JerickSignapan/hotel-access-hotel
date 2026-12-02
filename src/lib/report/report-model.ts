import { reviewStatusLabels } from "@/lib/anomaly-query";
import type { AnalysisStat } from "@/lib/mock-data/analysis";
import type { RoomSummary } from "@/lib/rooms";
import type {
  AccessLogEntry,
  Anomaly,
  AnomalyCategory,
  InvestigationNote,
  Reservation,
  ReviewStatus,
  RiskLevel,
} from "@/lib/types";

/* ---------- Scope ---------- */

export type ExportScope =
  | { kind: "all" }
  | { kind: "high" }
  | { kind: "room"; room: string }
  | { kind: "date"; day: number }
  | {
      kind: "filtered";
      risk: "all" | RiskLevel;
      status: "all" | ReviewStatus;
      category: "all" | AnomalyCategory;
    };

export function scopeLabel(scope: ExportScope) {
  switch (scope.kind) {
    case "all":
      return "All anomalies";
    case "high":
      return "High-risk only";
    case "room":
      return `Room ${scope.room}`;
    case "date":
      return `Dec ${scope.day}, 2026`;
    case "filtered": {
      const parts = [
        scope.risk !== "all" && `${scope.risk[0].toUpperCase()}${scope.risk.slice(1)} risk`,
        scope.status !== "all" && reviewStatusLabels[scope.status],
        scope.category !== "all" && scope.category,
      ].filter(Boolean);
      return parts.length ? `Filtered: ${parts.join(" · ")}` : "Filtered: no filters";
    }
  }
}

/** Short slug for file names, e.g. "high-risk", "room-305". */
export function scopeSlug(scope: ExportScope) {
  switch (scope.kind) {
    case "all":
      return "";
    case "high":
      return "high-risk";
    case "room":
      return `room-${scope.room}`;
    case "date":
      return `dec-${scope.day}`;
    case "filtered":
      return "filtered";
  }
}

/* ---------- Model ---------- */

export interface ReportSource {
  hotelName: string;
  property: string;
  auditId: string;
  /** "Dec 1 – Dec 3, 2026" */
  period: string;
  auditRunAt: string;
  stats: AnalysisStat[];
  summary: string;
  confidence: string;
  anomalies: Anomaly[];
  logs: AccessLogEntry[];
  reservations: Reservation[];
  rooms: RoomSummary[];
  notes: InvestigationNote[];
}

export interface ReportModel extends Omit<ReportSource, "anomalies" | "logs" | "reservations" | "rooms" | "notes"> {
  scope: string;
  generatedAt: string;
  generatedBy: string;
  anomalies: Anomaly[];
  logs: AccessLogEntry[];
  reservations: (Reservation & { doorEvents: number; flaggedEvents: number; anomalyIds: string[] })[];
  rooms: RoomSummary[];
  notes: InvestigationNote[];
}

const day = (at: string) => Number(at.slice(8, 10));
const anomalyDay = (a: Anomaly) => Number(/\b(\d{1,2})\b/.exec(a.accessAt)?.[1] ?? 0);

export function buildReportModel(
  src: ReportSource,
  scope: ExportScope,
  meta: { generatedAt: string; generatedBy: string }
): ReportModel {
  const anomalies = src.anomalies.filter((a) => {
    switch (scope.kind) {
      case "all":
        return true;
      case "high":
        return a.risk === "high";
      case "room":
        return a.room === scope.room;
      case "date":
        return anomalyDay(a) === scope.day;
      case "filtered":
        return (
          (scope.risk === "all" || a.risk === scope.risk) &&
          (scope.status === "all" || a.status === scope.status) &&
          (scope.category === "all" || a.category === scope.category)
        );
    }
  });

  const scopedRooms = new Set(anomalies.map((a) => a.room));
  const logs = src.logs.filter((l) => {
    switch (scope.kind) {
      case "all":
        return true;
      case "room":
        return l.room === scope.room;
      case "date":
        return day(l.openTime) === scope.day;
      default:
        return scopedRooms.has(l.room);
    }
  });

  const logRooms = new Set(logs.map((l) => l.room));
  const reservations = src.reservations
    .filter((r) => scope.kind === "all" || r.rooms.some((room) => logRooms.has(room)))
    .map((r) => {
      const events = logs.filter((l) => r.rooms.includes(l.room));
      return {
        ...r,
        doorEvents: events.length,
        flaggedEvents: events.filter((e) => e.audit === "flagged").length,
        anomalyIds: anomalies.filter((a) => a.reservationId === r.id).map((a) => a.id),
      };
    });

  const anomalyIds = new Set(anomalies.map((a) => a.id));

  return {
    ...src,
    scope: scopeLabel(scope),
    generatedAt: meta.generatedAt,
    generatedBy: meta.generatedBy,
    anomalies,
    logs: [...logs].sort((a, b) => b.openTime.localeCompare(a.openTime)),
    reservations,
    rooms: src.rooms.filter((r) => scope.kind === "all" || logRooms.has(r.room) || scopedRooms.has(r.room)),
    notes: src.notes.filter((n) => anomalyIds.has(n.anomalyId)),
  };
}
