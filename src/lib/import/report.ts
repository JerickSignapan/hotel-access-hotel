import type { ValidationCheck } from "@/lib/types";

export type ImportKind = "doorlock" | "reservation";

/** One file of a multi-file doorlock upload (e.g. one export per room). */
export interface ImportedFile {
  name: string;
  bytes: number;
  status: "ready" | "error";
  error: string | null;
  /** Events this file added (after removing ones already uploaded). */
  added: number;
  rooms: string[];
  range: { from: string; to: string } | null;
}

/** Validation result for one uploaded file, as shown on Upload & Analyze. */
export interface ImportReport {
  kind: ImportKind;
  fileName: string;
  sizeLabel: string;
  /** "ready" = usable; "error" = can't be used (see `error`). */
  status: "ready" | "error";
  error: string | null;
  checks: ValidationCheck[];
  columnsUsed: string[];
  preview: { headers: string[]; rows: string[][] };
  /** Rows kept after clean-up. */
  rowsKept: number;
  /** First/last date covered, "YYYY-MM-DD". */
  range: { from: string; to: string } | null;
  /** Room numbers found in the file (sorted). */
  rooms: string[];
  uploadedAt: string;
  uploadedBy: string;
  /** Doorlock only: every file in this upload when there is more than one. */
  files?: ImportedFile[];
  /** Doorlock only: events dropped because an earlier file already had them. */
  crossFileDuplicates?: number;
}

export function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2025-09-08" → "Sep 8, 2025" */
export function shortDate(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function rangeLabel(from: string, to: string) {
  const days = Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86_400_000) + 1;
  return `${shortDate(from)} – ${shortDate(to)} (${days.toLocaleString()} day${days === 1 ? "" : "s"})`;
}

export const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? "" : "s"}`;

export const sortRooms = (rooms: Iterable<string>) => [...new Set(rooms)].sort((a, b) => Number(a) - Number(b));

/** How the two uploads line up — dates and rooms present in both. */
export function overlapOf(a: ImportReport | undefined, b: ImportReport | undefined) {
  if (!a?.range || !b?.range) return null;
  const from = a.range.from > b.range.from ? a.range.from : b.range.from;
  const to = a.range.to < b.range.to ? a.range.to : b.range.to;
  const roomsB = new Set(b.rooms);
  return {
    period: from <= to ? { from, to } : null,
    sharedRooms: a.rooms.filter((r) => roomsB.has(r)),
  };
}
