import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as XLSX from "xlsx";

import { dateOptions, daysBetween, matchDate, spanLabel } from "@/lib/date-filter";
import { classifyHolder, parseRoom } from "@/lib/import/doorlock";
import { exportFilterChecks, parseAmount, parseStatus, splitRooms } from "@/lib/import/reservations";
import { parseDateTime, readTable } from "@/lib/import/sheet";
import { grounded } from "@/server/ai";

describe("date filters", () => {
  it("matches days and months, not day-of-month across months", () => {
    assert.equal(matchDate("2026-08-03T10:00:00", "2026-08-03"), true);
    assert.equal(matchDate("2026-08-03T10:00:00", "2026-08"), true);
    assert.equal(matchDate("2026-07-03T10:00:00", "2026-08-03"), false);
    assert.equal(matchDate(undefined, "all"), true);
  });

  it("lists days for short periods and months for long exports", () => {
    assert.deepEqual(dateOptions(["2026-08-01T01:00", "2026-08-02T01:00"]).map((o) => o.value), ["all", "2026-08-01", "2026-08-02"]);
    const year = daysBetween("2025-09-08", "2026-08-23").map((d) => `${d}T10:00`);
    const opts = dateOptions(year, { focus: { from: "2026-08-20", to: "2026-08-23" } });
    assert.equal(opts.filter((o) => o.value.length === 7).length, 12);
    assert.deepEqual(opts.slice(-4).map((o) => o.value), ["2026-08-20", "2026-08-21", "2026-08-22", "2026-08-23"]);
  });

  it("labels spans", () => {
    assert.equal(spanLabel("2026-07-30", "2026-08-23"), "Jul 30 – Aug 23, 2026");
    assert.equal(spanLabel("2025-12-30", "2026-01-02"), "Dec 30, 2025 – Jan 2, 2026");
  });
});

describe("import parsing", () => {
  it("reads room numbers and holder spellings from the doorlock export", () => {
    assert.equal(parseRoom("double - 101"), "101");
    assert.equal(parseRoom(305), "305");
    assert.deepEqual(classifyHolder("GUEDT", "GUEST", "101", []), { holder: "Guest", holderKind: "guest" });
    assert.deepEqual(classifyHolder("101", "GUEST", "101", []), { holder: "Guest", holderKind: "guest" });
    assert.deepEqual(classifyHolder("Hk", "MASTER", "101", []), { holder: "HOUSEKEEPING", holderKind: "staff" });
    assert.equal(classifyHolder("HOUSEKEEPING SUPERVI", "MASTER", "101", []).holder, "HOUSEKEEPING SUPERVISOR");
    assert.equal(classifyHolder("", "AUTH", "101", []).holderKind, "unknown");
  });

  it("splits multi-room bookings and reads statuses", () => {
    assert.deepEqual(splitRooms("209, 412"), ["209", "412"]);
    assert.deepEqual(splitRooms("205-Q, 310"), ["205", "310"]);
    assert.equal(parseAmount(2499), 2499);
    assert.equal(parseAmount("₱2,499.00"), 2499);
    assert.equal(parseAmount("0"), 0);
    assert.equal(parseAmount(""), null);
    assert.equal(parseStatus("Checked Out"), "Checked Out");
    assert.equal(parseStatus("No-Show"), "No Show");
  });

  it("warns when a Cloudbeds export is filtered by booking date", () => {
    const real =
      "Booking Date Time - Property <= 2026-08-01T00:00:00.000Z AND Booking Date Time - Property All AND Check-In Date All AND Primary Guest Full Name All AND Reservation Number All AND Check-Out Date >= 2026-08-01T00:00:00.000Z";
    const [check] = exportFilterChecks(real);
    assert.equal(check.level, "warn");
    assert.match(check.value, /on or before 2026-08-01/);
    assert.equal(exportFilterChecks("Booking Date Time - Property All AND Check-Out Date >= 2026-01-01T00:00:00.000Z")[0].level, "ok");
    assert.deepEqual(exportFilterChecks(null), []);
  });

  it("treats FO / Front Office holders as front desk staff", () => {
    assert.equal(classifyHolder("FO", "MASTER", "101", []).holder, "FRONT DESK");
    assert.equal(classifyHolder("Front Office", "MASTER", "101", []).holder, "FRONT DESK");
  });

  it("parses the date formats seen in hotel exports", () => {
    assert.equal(parseDateTime("2026-08-23 00:52:34")?.iso, "2026-08-23T00:52:34");
    assert.equal(parseDateTime("12/3/2026 11:56 PM")?.iso, "2026-12-03T23:56:00");
    assert.equal(parseDateTime("03-Dec-2026")?.iso, "2026-12-03T00:00:00");
    assert.equal(parseDateTime("2026-02-30"), null);
  });

  it("takes the label of HYPERLINK formulas that have no cached value (Cloudbeds)", () => {
    const ws: XLSX.WorkSheet = {
      "!ref": "A1:C2",
      A1: { t: "s", v: "Reservation Number" },
      B1: { t: "s", v: "Primary Guest Full Name" },
      C1: { t: "s", v: "Reservation Status" },
      A2: { t: "z", f: 'HYPERLINK("https://example.test/r/1", "2998430467419")' } as XLSX.CellObject,
      B2: { t: "z", f: 'HYPERLINK("https://example.test/g/1", "Dexter Agbas")' } as XLSX.CellObject,
      C2: { t: "s", v: "Checked Out" },
    };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const data = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
    const table = readTable(data, ["Reservation Number", "Primary Guest Full Name", "Reservation Status"], 3);
    assert.equal(table.rows[0]["Reservation Number"], "2998430467419");
    assert.equal(table.rows[0]["Primary Guest Full Name"], "Dexter Agbas");
  });
});

describe("AI number check", () => {
  it("rejects wording that adds numbers not in the facts", () => {
    const facts = "22 findings, 2 high-risk, 18 medium, room 101, Aug 14 1:56 PM, 1,196 events";
    assert.equal(grounded("22 findings; 2 are high-risk in room 101 (1196 events).", facts), true);
    assert.equal(grounded("22 findings with 8 high-risk.", facts), false);
  });
});
