import { matchDate } from "@/lib/date-filter";
import { formatLongDateTime } from "@/lib/format";
import type { AccessLogEntry, CardType, HolderKind } from "@/lib/types";

export interface AccessLogFilters {
  search: string;
  /** "all", a month "YYYY-MM" or a day "YYYY-MM-DD". */
  day: string;
  floor: string;
  cardType: "all" | CardType;
  holderKind: "all" | HolderKind;
  onlyFlagged: boolean;
  onlyNormal: boolean;
}

export const defaultAccessLogFilters: AccessLogFilters = {
  search: "",
  day: "all",
  floor: "all",
  cardType: "all",
  holderKind: "all",
  onlyFlagged: false,
  onlyNormal: false,
};

export type SortKey = "room" | "openTime";
export interface SortState {
  key: SortKey;
  dir: "asc" | "desc";
}

export function filterAccessLogs(logs: AccessLogEntry[], f: AccessLogFilters) {
  const q = f.search.trim().toLowerCase();
  return logs.filter((log) => {
    if (q && ![log.room, log.holder, log.issuer].some((v) => v.toLowerCase().includes(q))) {
      return false;
    }
    if (!matchDate(log.openTime, f.day)) return false;
    if (f.floor !== "all" && log.floor !== Number(f.floor)) return false;
    if (f.cardType !== "all" && log.cardType !== f.cardType) return false;
    if (f.holderKind !== "all" && log.holderKind !== f.holderKind) return false;
    if (f.onlyFlagged && log.audit !== "flagged") return false;
    if (f.onlyNormal && log.audit === "flagged") return false;
    return true;
  });
}

export function sortAccessLogs(logs: AccessLogEntry[], sort: SortState) {
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...logs].sort((a, b) => {
    const primary =
      sort.key === "room"
        ? Number(a.room) - Number(b.room)
        : a.openTime.localeCompare(b.openTime);
    // Ties: newest first.
    return sign * primary || b.openTime.localeCompare(a.openTime);
  });
}

const CSV_COLUMNS: [string, (l: AccessLogEntry) => string | number][] = [
  ["Community", (l) => l.community],
  ["Building", (l) => l.building],
  ["Floor", (l) => l.floor],
  ["Room", (l) => l.room],
  ["Holder", (l) => l.holder],
  ["Issuer", (l) => l.issuer],
  ["Card Type", (l) => l.cardType],
  ["Open Way", (l) => l.openWay],
  ["Record Type", (l) => l.recordType],
  ["Open Time", (l) => formatLongDateTime(l.openTime)],
  ["Audit", (l) => l.audit],
  ["Anomaly ID", (l) => l.anomalyId ?? ""],
];

function csvCell(value: string | number) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const accessLogCsvHeader = () => CSV_COLUMNS.map(([h]) => h).join(",");
export const accessLogCsvRow = (l: AccessLogEntry) => CSV_COLUMNS.map(([, get]) => csvCell(get(l))).join(",");

export function accessLogsToCsv(logs: AccessLogEntry[]) {
  return [accessLogCsvHeader(), ...logs.map(accessLogCsvRow)].join("\r\n");
}
