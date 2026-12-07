import type { AccessLogEntry, CardType, HolderKind, ValidationCheck } from "@/lib/types";
import { plural, rangeLabel, sortRooms, type ImportReport } from "./report";
import { cell, HeaderNotFound, mostCommon, parseDateTime, readTable, text, type SheetRow } from "./sheet";

/** Columns of the doorlock export, in file order. */
export const DOORLOCK_COLUMNS = [
  "Community",
  "Building",
  "Floor",
  "Room",
  "Record Type",
  "Record From",
  "Holder",
  "Issuer",
  "Card Type",
  "Open Way",
  "Charge",
  "Open Time",
] as const;

const REQUIRED = ["Room", "Holder", "Card Type", "Open Way", "Open Time"];
const USED = DOORLOCK_COLUMNS.filter((c) => c !== "Charge");
const CARD_TYPES: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];

export type DoorEvent = Omit<AccessLogEntry, "id">;

/* ---------- Field clean-up ---------- */

/** "double - 101" → "101"; "305" → "305"; 101 → "101". */
export function parseRoom(value: unknown): string | null {
  const s = text(value);
  const m = /(\d{2,5})(?!.*\d)/.exec(s);
  return m ? String(Number(m[1])) : null;
}

function parseFloor(value: unknown, room: string): number {
  const m = /(\d+)/.exec(text(value));
  return m ? Number(m[1]) : Math.floor(Number(room) / 100);
}

function parseOpenWay(value: unknown): AccessLogEntry["openWay"] | null {
  const s = text(value).toUpperCase();
  if (["RF", "CARD", "IC", "IC CARD", "M1"].includes(s)) return "Card";
  if (["BLE", "BLUETOOTH", "MOBILE", "APP", "MOBILE KEY"].includes(s)) return "Mobile key";
  if (s === "QR" || s === "QR CODE") return "QR code";
  return null;
}

const STAFF_PATTERNS: [RegExp, string][] = [
  [/^h\.?k\.?$|house\s*keep/i, "HOUSEKEEPING"],
  [/front\s*(desk|office)|^f\.?[do]\.?$|reception/i, "FRONT DESK"],
  [/mainten|engineer/i, "MAINTENANCE"],
  [/security|guard/i, "SECURITY DESK"],
];

/**
 * Classify the free-text Holder column. Guest cards rarely carry names in this
 * export ("GUEST", "guest", "GUEDT", or the room number), so they collapse to
 * "Guest"; staff spellings collapse to the authorised-holder names.
 */
export function classifyHolder(
  raw: unknown,
  cardType: CardType,
  room: string,
  authorised: string[]
): { holder: string; holderKind: HolderKind } {
  const s = text(raw);
  if (!s) return { holder: "(blank)", holderKind: "unknown" };

  const upper = s.toUpperCase();
  const supervisor = /supervi/i.test(s);
  for (const [re, name] of STAFF_PATTERNS) {
    if (re.test(s)) return { holder: supervisor ? `${name} SUPERVISOR` : name, holderKind: "staff" };
  }
  const listed = authorised.find((a) => upper === a || upper.startsWith(a));
  if (listed) return { holder: listed, holderKind: "staff" };

  if (/^gue?s?t$|^gu[e3]dt$|^guest\b/i.test(s)) return { holder: "Guest", holderKind: "guest" };
  if (/^\d+(\.0+)?$/.test(s)) {
    return Number(s) === Number(room)
      ? { holder: "Guest", holderKind: "guest" }
      : { holder: `Card ${Number(s)}`, holderKind: cardType === "GUEST" ? "guest" : "unknown" };
  }
  if (/^[^@\s]+@[^@\s]+$/.test(s)) return { holder: s.toLowerCase(), holderKind: "staff" };
  if (cardType === "GUEST") return { holder: s, holderKind: "guest" };
  return { holder: s, holderKind: "unknown" };
}

/* ---------- Parser ---------- */

export interface DoorlockResult {
  report: Omit<ImportReport, "fileName" | "sizeLabel" | "uploadedAt" | "uploadedBy">;
  events: DoorEvent[];
}

export function parseDoorlock(data: ArrayBuffer | Uint8Array, authorised: string[]): DoorlockResult {
  let table;
  try {
    table = readTable(data, [...DOORLOCK_COLUMNS], 5);
  } catch (err) {
    if (err instanceof HeaderNotFound) {
      return fail("This doesn’t look like a doorlock report — couldn’t find columns such as Room, Holder, Card Type and Open Time.");
    }
    throw err;
  }
  const has = (c: string) => table.headers.some((h) => h.toLowerCase() === c.toLowerCase());
  const missingCols = REQUIRED.filter((c) => !has(c));
  if (missingCols.length) {
    return fail(`Missing required column${missingCols.length > 1 ? "s" : ""}: ${missingCols.join(", ")}.`);
  }

  let missingFields = 0;
  let invalidTime = 0;
  let invalidOther = 0;
  let duplicates = 0;
  let renamedHolders = 0;
  let blankHolders = 0;
  const formats: string[] = [];
  const seen = new Set<string>();
  const corrections = new Set<string>();
  const rooms = new Set<string>();
  const events: DoorEvent[] = [];

  for (const row of table.rows) {
    const roomCell = cell(row, "Room");
    const cardCell = text(cell(row, "Card Type")).toUpperCase();
    const timeCell = cell(row, "Open Time");
    if (!text(roomCell) || !cardCell || !text(timeCell)) {
      missingFields++;
      continue;
    }
    const time = parseDateTime(timeCell);
    if (!time) {
      invalidTime++;
      continue;
    }
    const room = parseRoom(roomCell);
    const cardType = CARD_TYPES.find((c) => c === cardCell);
    const openWay = parseOpenWay(cell(row, "Open Way"));
    if (!room || !cardType || !openWay) {
      invalidOther++;
      continue;
    }
    formats.push(time.format);

    const holderRaw = text(cell(row, "Holder"));
    const key = [room, cardType, holderRaw, openWay, time.iso].join("|");
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);

    const { holder, holderKind } = classifyHolder(holderRaw, cardType, room, authorised);
    if (!holderRaw) blankHolders++;
    // Count real corrections (GUEDT, Hk, "101"), not capitalisation (guest → Guest).
    else if (holder.toLowerCase() !== holderRaw.toLowerCase()) {
      renamedHolders++;
      if (corrections.size < 3) corrections.add(`${holderRaw} → ${holder}`);
    }
    rooms.add(room);

    events.push({
      community: text(cell(row, "Community")),
      building: text(cell(row, "Building")),
      floor: parseFloor(cell(row, "Floor"), room),
      room,
      roomLabel: text(roomCell),
      holder,
      holderKind,
      holderRaw,
      issuer: text(cell(row, "Issuer")),
      cardType,
      openWay,
      recordType: text(cell(row, "Record Type")) || "Unlock",
      recordFrom: text(cell(row, "Record From")) || undefined,
      openTime: time.iso,
      audit: "pending",
    });
  }

  if (!events.length) return fail("No usable door events were found in this file.");

  events.sort((a, b) => b.openTime.localeCompare(a.openTime));
  const from = events[events.length - 1].openTime;
  const to = events[0].openTime;
  const format = mostCommon(formats) ?? "";
  const mixed = new Set(formats).size > 1;
  const skipped = invalidTime + invalidOther;

  const checks: ValidationCheck[] = [
    { label: "Total rows detected", value: table.rows.length.toLocaleString(), level: "ok" },
    {
      label: "Columns detected",
      value: `${DOORLOCK_COLUMNS.filter(has).length} of ${DOORLOCK_COLUMNS.length} expected`,
      level: DOORLOCK_COLUMNS.every(has) ? "ok" : "warn",
    },
    {
      label: "Missing required fields",
      value: missingFields ? `${plural(missingFields, "row")} skipped (blank Room, Card Type or Open Time)` : "None",
      level: missingFields ? "warn" : "ok",
    },
    {
      label: "Invalid records",
      value: skipped
        ? [invalidTime && `${plural(invalidTime, "row")} with unreadable Open Time`, invalidOther && `${plural(invalidOther, "row")} with unknown room, card type or open way`]
            .filter(Boolean)
            .join("; ")
        : "None",
      level: skipped ? "warn" : "ok",
    },
    {
      label: "Date format",
      value: `${format}${mixed ? " (mixed formats)" : ""} — valid`,
      level: mixed ? "warn" : "ok",
    },
    {
      label: "Room number parsing",
      value: `${events.length.toLocaleString()} parsed · ${plural(rooms.size, "room")}`,
      level: "ok",
    },
    {
      label: "Duplicate records",
      value: duplicates ? `${plural(duplicates, "exact duplicate")} removed` : "None",
      level: duplicates ? "warn" : "ok",
    },
    {
      label: "Holder clean-up",
      value: `${renamedHolders ? `${plural(renamedHolders, "holder")} corrected (e.g. ${[...corrections].join(", ")})` : "No corrections needed"}${blankHolders ? ` · ${blankHolders} blank` : ""}`,
      level: blankHolders ? "warn" : "ok",
    },
    { label: "Period covered", value: rangeLabel(from, to), level: "ok" },
  ];

  return {
    events,
    report: {
      kind: "doorlock",
      status: "ready",
      error: null,
      checks,
      columnsUsed: USED.filter(has),
      preview: {
        headers: ["Room", "Holder", "As exported", "Card Type", "Open Way", "Open Time"],
        rows: events.slice(0, 5).map((e) => [e.room, e.holder, e.holderRaw || "(blank)", e.cardType, e.openWay, e.openTime.replace("T", " ")]),
      },
      rowsKept: events.length,
      range: { from: from.slice(0, 10), to: to.slice(0, 10) },
      rooms: sortRooms(rooms),
    },
  };

  function fail(error: string): DoorlockResult {
    return {
      events: [],
      report: {
        kind: "doorlock",
        status: "error",
        error,
        checks: [],
        columnsUsed: [],
        preview: { headers: [], rows: [] },
        rowsKept: 0,
        range: null,
        rooms: [],
      },
    };
  }
}

export type { SheetRow };
