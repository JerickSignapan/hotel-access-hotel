import type { Reservation, ReservationStatus, ValidationCheck } from "@/lib/types";
import { plural, rangeLabel, sortRooms, type ImportReport } from "./report";
import { cell, HeaderNotFound, mostCommon, parseDateTime, readTable, slashDatesDayFirst, text, type SheetRow } from "./sheet";

/** Logical fields and the column names different PMS exports use for them. */
const FIELDS = {
  number: ["Reservation Number", "Reservation No.", "Reservation ID", "Confirmation Number", "Booking ID"],
  guest: ["Primary Guest Full Name", "Guest Name", "Guest Full Name", "Guest", "Name"],
  status: ["Reservation Status", "Status"],
  rooms: ["Room Numbers", "Room Number", "Room No.", "Room"],
  roomTypes: ["Room Types", "Room Type"],
  checkIn: ["Check-In Date", "Check In Date", "Check-In", "Arrival Date", "Arrival"],
  checkOut: ["Check-Out Date", "Check Out Date", "Check-Out", "Departure Date", "Departure"],
  guests: ["Guest Count", "Guests", "No. of Guests", "Adults"],
  roomCount: ["Room Count", "Rooms"],
  grandTotal: ["Grand Total", "Total Amount", "Reservation Total"],
} as const;

type Field = keyof typeof FIELDS;
// Status is optional: some exports (Cloudbeds guest list) have no status column.
const REQUIRED: Field[] = ["rooms", "checkIn", "checkOut"];
const LABEL: Record<Field, string> = {
  number: "Reservation Number",
  guest: "Guest Name",
  status: "Reservation Status",
  rooms: "Room Numbers",
  roomTypes: "Room Types",
  checkIn: "Check-In Date",
  checkOut: "Check-Out Date",
  guests: "Guest Count",
  roomCount: "Room Count",
  grandTotal: "Grand Total",
};

/** "₱2,499.00" → 2499; blank or unreadable → null. */
export function parseAmount(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const s = text(value).replace(/[^0-9.\-]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export type ImportedReservation = Omit<Reservation, "id"> & { number: string | null; roomTypes: string };

/**
 * Cloudbeds prints the report's filters in a footer row. A Booking Date filter drops
 * every stay booked after that date (walk-ins, late bookings), so those rooms would
 * look empty and every door opening there would be flagged.
 */
export function exportFilterChecks(filters: string | null): ValidationCheck[] {
  if (!filters) return [];
  const booking = /booking date[^A]*?(<=|<|>=|>)\s*(\d{4}-\d{2}-\d{2})/i.exec(filters);
  const status = /reservation status\s+(?!all\b)([^A]+?)(?:\s+AND\b|$)/i.exec(filters);
  const out: ValidationCheck[] = [];
  if (booking) {
    out.push({
      label: "Export filter",
      value: `Only bookings made ${booking[1].startsWith("<") ? "on or before" : "on or after"} ${booking[2]} — stays booked ${booking[1].startsWith("<") ? "later" : "earlier"} (walk-ins, late bookings) are missing. Export again with Booking Date set to All.`,
      level: "warn",
    });
  }
  if (status) {
    out.push({ label: "Export filter", value: `Reservation Status limited to ${status[1].trim()} — export all statuses.`, level: "warn" });
  }
  if (!out.length) out.push({ label: "Export filters", value: "No filter that removes stays", level: "ok" });
  return out;
}

export function parseStatus(value: unknown): ReservationStatus | null {
  const s = text(value).toLowerCase();
  if (!s) return null;
  if (s.includes("checked out") || s.includes("check-out") || s === "checkedout") return "Checked Out";
  if (s.includes("checked in") || s.includes("in-house") || s.includes("in house")) return "Checked In";
  if (s.includes("cancel")) return "Cancelled";
  if (s.includes("no show") || s.includes("no-show") || s === "noshow") return "No Show";
  if (s.includes("confirm") || s.includes("reserved") || s.includes("booked") || s.includes("pending")) return "Reserved";
  return null;
}

export function splitRooms(value: unknown): string[] {
  return text(value)
    .split(/[,;/&]+/)
    .map((p) => /(\d{2,5})/.exec(p)?.[1])
    .filter((r): r is string => Boolean(r))
    .map((r) => String(Number(r)));
}

export interface ReservationResult {
  report: Omit<ImportReport, "fileName" | "sizeLabel" | "uploadedAt" | "uploadedBy">;
  reservations: ImportedReservation[];
}

export function parseReservations(
  data: ArrayBuffer | Uint8Array,
  times: { checkIn: string; checkOut: string },
  /** Local "today" ("YYYY-MM-DD"), to give stays a status when the export has none. */
  today: string = new Date().toISOString().slice(0, 10)
): ReservationResult {
  const all = Object.values(FIELDS).flat();
  let table;
  try {
    table = readTable(data, all, 3);
  } catch (err) {
    if (err instanceof HeaderNotFound) {
      return fail(
        "This doesn’t look like a reservation report — couldn’t find columns such as Reservation Status, Room Numbers, Check-In Date and Check-Out Date."
      );
    }
    throw err;
  }
  const column = {} as Record<Field, string | null>;
  (Object.keys(FIELDS) as Field[]).forEach((f) => {
    column[f] =
      FIELDS[f].find((name) => table.headers.some((h) => h.toLowerCase() === name.toLowerCase())) ?? null;
  });
  const missingCols = REQUIRED.filter((f) => !column[f]);
  if (missingCols.length) {
    return fail(`Missing required column${missingCols.length > 1 ? "s" : ""}: ${missingCols.map((f) => LABEL[f]).join(", ")}.`);
  }

  const get = (row: SheetRow, f: Field) => (column[f] ? cell(row, column[f]!) : null);
  const hasStatus = Boolean(column.status);
  const dayFirst = slashDatesDayFirst(table.rows.flatMap((r) => [get(r, "checkIn"), get(r, "checkOut")]));

  let missingFields = 0;
  let badDates = 0;
  let badOrder = 0;
  let unknownStatus = 0;
  let unassigned = 0;
  let duplicates = 0;
  let blankNumbers = 0;
  let blankNames = 0;
  let dateOnly = 0;
  let roomsFound = 0;
  let multiRoomRows = 0;
  let zeroSales = 0;
  const formats: string[] = [];
  const statusCount = new Map<ReservationStatus, number>();
  const seen = new Set<string>();
  const reservations: ImportedReservation[] = [];

  for (const row of table.rows) {
    const statusCell = get(row, "status");
    const inCell = get(row, "checkIn");
    const outCell = get(row, "checkOut");
    if ((hasStatus && !text(statusCell)) || !text(inCell) || !text(outCell)) {
      missingFields++;
      continue;
    }
    let status = hasStatus ? parseStatus(statusCell) : null;
    if (hasStatus && !status) {
      unknownStatus++;
      continue;
    }
    const inDate = parseDateTime(inCell, { dayFirst });
    const outDate = parseDateTime(outCell, { dayFirst });
    if (!inDate || !outDate) {
      badDates++;
      continue;
    }
    formats.push(inDate.format);

    if (!status) {
      // No status column: work it out from the dates (a stay that ended is checked out).
      status = outDate.iso.slice(0, 10) < today ? "Checked Out" : inDate.iso.slice(0, 10) <= today ? "Checked In" : "Reserved";
    }
    const rooms = splitRooms(get(row, "rooms"));
    if (!rooms.length) {
      if (!hasStatus) {
        unassigned++;
        continue;
      }
      // Cancelled / no-show bookings often never got a room.
      if (status === "Cancelled" || status === "No Show") unassigned++;
      else missingFields++;
      continue;
    }

    const isDateOnly = (iso: string, fmt: string) => !/hh:mm/.test(fmt) && iso.endsWith("T00:00:00");
    const inOnly = isDateOnly(inDate.iso, inDate.format);
    const outOnly = isDateOnly(outDate.iso, outDate.format);
    if (inOnly || outOnly) dateOnly++;
    const checkIn = inOnly ? `${inDate.iso.slice(0, 10)}T${times.checkIn}:00` : inDate.iso;
    const checkOut = outOnly ? `${outDate.iso.slice(0, 10)}T${times.checkOut}:00` : outDate.iso;
    if (checkOut <= checkIn) {
      badOrder++;
      continue;
    }

    const number = text(get(row, "number")) || null;
    const guestName = text(get(row, "guest"));
    const key = [number ?? "", guestName, rooms.join(","), checkIn, checkOut, status].join("|");
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);

    if (!number) blankNumbers++;
    if (!guestName) blankNames++;
    roomsFound += rooms.length;
    if (rooms.length > 1) multiRoomRows++;
    statusCount.set(status, (statusCount.get(status) ?? 0) + 1);

    const guests = Number(text(get(row, "guests")));
    reservations.push({
      number,
      guest: guestName || "Guest (name not in report)",
      rooms,
      roomTypes: text(get(row, "roomTypes")),
      status,
      checkIn,
      checkOut,
      guests: Number.isFinite(guests) && guests > 0 ? guests : 1,
      grandTotal: column.grandTotal ? parseAmount(get(row, "grandTotal")) : null,
    });
    if (column.grandTotal && reservations[reservations.length - 1].grandTotal === 0 && (status === "Checked Out" || status === "Checked In" || status === "Reserved")) zeroSales++;
  }

  if (!reservations.length) return fail("No usable reservations were found in this file.");

  const kept = reservations.length;
  const from = reservations.reduce((m, r) => (r.checkIn < m ? r.checkIn : m), reservations[0].checkIn);
  const to = reservations.reduce((m, r) => (r.checkOut > m ? r.checkOut : m), reservations[0].checkOut);
  const usedCols = (Object.keys(FIELDS) as Field[]).filter((f) => column[f]).map((f) => column[f]!);
  const invalid = badDates + badOrder + unknownStatus;
  const fmt12 = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
  };

  const checks: ValidationCheck[] = [
    { label: "Total rows detected", value: table.rows.length.toLocaleString(), level: "ok" },
    {
      label: "Columns detected",
      value: `${table.headers.length} (${usedCols.length} used for audit)`,
      level: "ok",
    },
    {
      label: "Missing required fields",
      value: missingFields ? `${plural(missingFields, "row")} skipped (blank status, room or dates)` : "None",
      level: missingFields ? "warn" : "ok",
    },
    {
      label: "Invalid records",
      value: invalid
        ? [
            badDates && `${plural(badDates, "row")} with unreadable dates`,
            badOrder && `${plural(badOrder, "row")} with check-out before check-in`,
            unknownStatus && `${plural(unknownStatus, "row")} with unknown status`,
          ]
            .filter(Boolean)
            .join("; ")
        : "None",
      level: invalid ? "warn" : "ok",
    },
    {
      label: "Date format",
      value: `${mostCommon(formats) ?? ""} — valid`,
      level: new Set(formats).size > 1 ? "warn" : "ok",
    },
    {
      label: "Room number parsing",
      value: `${plural(roomsFound, "room")} from ${plural(kept, "row")}${multiRoomRows ? " (multi-room split)" : ""}${unassigned ? ` · ${unassigned} ${hasStatus ? "cancelled/no-show" : "booking(s)"} without a room` : ""}`,
      level: "ok",
    },
    {
      label: "Duplicate records",
      value: duplicates ? `${plural(duplicates, "exact duplicate")} removed` : "None",
      level: duplicates ? "warn" : "ok",
    },
    {
      label: "Reservation numbers",
      value: blankNumbers ? `Blank in ${blankNumbers} of ${kept} rows — matched by room and dates` : "Present",
      level: blankNumbers ? "warn" : "ok",
    },
    {
      label: "Guest names",
      value: blankNames ? `Blank in ${blankNames} of ${kept} rows` : "Present",
      level: blankNames ? "warn" : "ok",
    },
    {
      label: "Stay times",
      value: dateOnly
        ? `Dates only — using check-in ${fmt12(times.checkIn)}, check-out ${fmt12(times.checkOut)} from Settings`
        : "Times included in report",
      level: "ok",
    },
    {
      label: "Statuses",
      value: hasStatus
        ? [...statusCount.entries()].map(([s, n]) => `${n} ${s.toLowerCase()}`).join(" · ")
        : `No status column — ${plural(kept, "stay")} treated as booked (status from the dates); cancelled or no-show bookings can't be told apart`,
      level: hasStatus ? "ok" : "warn",
    },
    {
      label: "Sales (Grand Total)",
      value: column.grandTotal
        ? zeroSales
          ? `${plural(zeroSales, "stay")} with ₱0 Grand Total — guest-card entries there are flagged as No Sales Recorded`
          : "Present on every stay"
        : "No Grand Total column — the no-sales check is skipped",
      level: column.grandTotal ? "ok" : "warn",
    },
    { label: "Period covered", value: rangeLabel(from, to), level: "ok" },
    ...exportFilterChecks(table.filters),
  ];

  return {
    reservations,
    report: {
      kind: "reservation",
      status: "ready",
      error: null,
      checks,
      columnsUsed: usedCols,
      preview: {
        headers: ["Reservation No.", "Guest", "Rooms", "Status", "Check-in", "Check-out", "Guests"],
        rows: reservations.slice(0, 5).map((r) => [
          r.number ?? "—",
          r.guest,
          r.rooms.join(", "),
          r.status,
          r.checkIn.replace("T", " ").slice(0, 16),
          r.checkOut.replace("T", " ").slice(0, 16),
          String(r.guests),
        ]),
      },
      rowsKept: kept,
      range: { from: from.slice(0, 10), to: to.slice(0, 10) },
      rooms: sortRooms(reservations.flatMap((r) => r.rooms)),
    },
  };

  function fail(error: string): ReservationResult {
    return {
      reservations: [],
      report: {
        kind: "reservation",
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
