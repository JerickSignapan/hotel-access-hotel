import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { AnalysisError, runEngine, type EngineEvent, type EngineReservation } from "@/lib/audit/engine";
import { defaultSettings } from "@/lib/settings";

let n = 0;
const ev = (
  room: string,
  at: string,
  cardType: EngineEvent["cardType"] = "GUEST",
  holder = "Guest",
  holderKind: EngineEvent["holderKind"] = "guest"
): EngineEvent => ({ id: `E${n++}`, room, floor: Number(room[0]), holder, holderKind, holderRaw: holder, cardType, openTime: at });

const reservations: EngineReservation[] = [
  { id: "R1", number: "111", guest: "Ana Cruz", rooms: ["201"], status: "Checked Out", checkIn: "2026-08-01T14:00:00", checkOut: "2026-08-03T11:00:00" },
  { id: "R2", number: "222", guest: "Ben Yu", rooms: ["202"], status: "Cancelled", checkIn: "2026-08-02T14:00:00", checkOut: "2026-08-04T11:00:00" },
  { id: "R3", number: "333", guest: "Cy Lim", rooms: ["203", "204"], status: "Checked Out", checkIn: "2026-08-01T14:00:00", checkOut: "2026-08-05T11:00:00" },
  { id: "R4", number: "444", guest: "Di Sy", rooms: ["207"], status: "Checked Out", checkIn: "2026-08-02T14:00:00", checkOut: "2026-08-03T11:00:00", grandTotal: 0 },
  { id: "R5", number: "555", guest: "Ed Go", rooms: ["208"], status: "Checked Out", checkIn: "2026-08-02T14:00:00", checkOut: "2026-08-03T11:00:00", grandTotal: 2499 },
];

function run(events: EngineEvent[], settings = defaultSettings) {
  const out = runEngine({ auditId: "AUD-2026-100", settings, events, reservations, previous: null });
  const verdict = (e: EngineEvent) => out.verdicts.get(e.id);
  const finding = (e: EngineEvent) => out.anomalies.find((a) => a.id === verdict(e)?.anomalyId);
  return { out, verdict, finding };
}

describe("detection engine", () => {
  it("accepts guest access during a stay, early arrival on the check-in day and within the grace period", () => {
    const early = ev("201", "2026-08-01T09:30:00");
    const during = ev("201", "2026-08-02T22:00:00");
    const grace = ev("201", "2026-08-03T11:20:00");
    const { verdict, out } = run([early, during, grace]);
    for (const e of [early, during, grace]) assert.equal(verdict(e)?.audit, "normal");
    assert.equal(out.anomalies.length, 0);
    assert.equal(out.result.reservationsMatched, "1 of 4");
  });

  it("flags post-checkout access and groups nearby events into one finding", () => {
    const a = ev("201", "2026-08-03T17:10:00");
    const b = ev("201", "2026-08-03T17:40:00");
    const { finding } = run([a, b]);
    const f = finding(a);
    assert.equal(f?.category, "Post-Checkout Access");
    assert.equal(f?.risk, "high"); // more than postCheckoutHighHours (6 h) after checkout
    assert.equal(f?.evidenceCount, 2);
    assert.equal(f?.guest, "Ana Cruz");
    assert.equal(f?.reservationId, "R1");
    assert.equal(finding(b)?.id, f?.id);
    assert.match(f?.explanation ?? "", /reservation 111/);
  });

  it("rates daytime post-checkout access within postCheckoutHighHours as medium", () => {
    const e = ev("201", "2026-08-03T12:10:00");
    assert.equal(run([e]).finding(e)?.risk, "medium");
    const later = ev("201", "2026-08-03T15:10:00"); // 4 h after checkout, under the 6 h default
    assert.equal(run([later]).finding(later)?.risk, "medium");
    const strict = { ...defaultSettings, postCheckoutHighHours: 2 };
    assert.equal(run([later], strict).finding(later)?.risk, "high");
  });

  it("treats access more than 24 h after the last checkout as vacant-room access", () => {
    const e = ev("201", "2026-08-05T10:00:00");
    const f = run([e]).finding(e);
    assert.equal(f?.category, "Vacant Room Access");
    assert.equal(f?.reservationStatus, "No active reservation");
  });

  it("flags guest access to a room whose only booking was cancelled", () => {
    const e = ev("202", "2026-08-03T12:00:00");
    assert.equal(run([e]).finding(e)?.reservationStatus, "Cancelled");
  });

  it("flags guest access to a room with no reservation, high-risk at night", () => {
    const night = ev("205", "2026-08-02T02:30:00");
    const day = ev("206", "2026-08-02T15:30:00");
    const { finding } = run([night, day]);
    assert.equal(finding(night)?.risk, "high");
    assert.equal(finding(night)?.reservationStatus, "Vacant (no reservation)");
    assert.equal(finding(day)?.risk, "medium");
  });

  it("rule 1: a guest card used 2+ times on a room with no reservation is high risk, even by day", () => {
    const twice = [ev("206", "2026-08-02T15:30:00"), ev("206", "2026-08-02T15:31:00")];
    const { finding } = run(twice);
    assert.equal(finding(twice[0])?.category, "Vacant Room Access");
    assert.equal(finding(twice[0])?.evidenceCount, 2);
    assert.equal(finding(twice[0])?.risk, "high");
  });

  it("rule 2: guest entries during a stay with ₱0 Grand Total are flagged as No Sales Recorded", () => {
    const free = ev("207", "2026-08-02T15:00:00");
    const paid = ev("208", "2026-08-02T15:00:00");
    const unknown = ev("201", "2026-08-02T15:00:00"); // no Grand Total in the report → not judged
    const { finding, verdict } = run([free, paid, unknown]);
    assert.equal(finding(free)?.category, "No Sales Recorded");
    assert.equal(finding(free)?.risk, "high");
    assert.match(finding(free)?.explanation ?? "", /reservation 444/);
    assert.equal(verdict(paid)?.audit, "normal");
    assert.equal(verdict(unknown)?.audit, "normal");
  });

  it("guest card the day before the check-in date is not covered by the stay (no early arrival by default)", () => {
    const dayBefore = ev("208", "2026-08-01T20:00:00");
    const { finding } = run([dayBefore]);
    assert.equal(finding(dayBefore)?.category, "Vacant Room Access");
    const lenient = { ...defaultSettings, earlyArrivalHours: 12 };
    assert.equal(run([dayBefore], lenient).verdict(dayBefore)?.audit, "normal");
  });

  it("checks staff cards: normal by day, unusual at night, unknown holders and emergency cards", () => {
    const day = ev("206", "2026-08-03T10:00:00", "MASTER", "HOUSEKEEPING", "staff");
    const nightOccupied = ev("204", "2026-08-03T03:00:00", "MASTER", "HOUSEKEEPING", "staff");
    const unknown = ev("206", "2026-08-03T10:05:00", "AUTH", "(blank)", "unknown");
    const emergency = ev("206", "2026-08-03T10:10:00", "EMERGENCY", "SECURITY DESK", "staff");
    const settings = { ...defaultSettings, cardRules: { ...defaultSettings.cardRules, EMERGENCY: "require-reason" as const } };
    const { verdict, finding } = run([day, nightOccupied, unknown, emergency], settings);
    assert.equal(verdict(day)?.audit, "staff-normal");
    assert.equal(finding(nightOccupied)?.category, "Unusual Time Access");
    assert.equal(finding(nightOccupied)?.risk, "medium");
    assert.equal(finding(unknown)?.category, "Unknown / Incomplete Record");
    assert.equal(finding(emergency)?.category, "Staff Access Audit");
  });

  it("emergency card: logged while a guest stays, flagged in a room with no guest, high when repeated", () => {
    const occupied = ev("204", "2026-08-03T10:00:00", "EMERGENCY", "admin@hotel.test", "staff");
    const vacant = ["10:00", "10:20", "10:40"].map((t) => ev("206", `2026-08-03T${t}:00`, "EMERGENCY", "admin@hotel.test", "staff"));
    const once = ev("205", "2026-08-02T15:00:00", "EMERGENCY", "admin@hotel.test", "staff");
    const { verdict, finding } = run([occupied, ...vacant, once]);
    assert.equal(verdict(occupied)?.audit, "staff-normal");
    assert.equal(finding(vacant[0])?.category, "Staff Access Audit");
    assert.equal(finding(vacant[0])?.evidenceCount, 3);
    assert.equal(finding(vacant[0])?.risk, "high");
    assert.equal(finding(once)?.risk, "medium");
    assert.equal(finding(once)?.reservationStatus, "Vacant (no reservation)");
  });

  it("flags repeated openings at the threshold", () => {
    const burst = Array.from({ length: 8 }, (_, i) => ev("203", `2026-08-04T16:0${i}:00`));
    const { finding } = run(burst);
    assert.equal(finding(burst[0])?.category, "Repeated Access");
    assert.equal(finding(burst[0])?.evidenceCount, 8);
    const fewer = Array.from({ length: 7 }, (_, i) => ev("203", `2026-08-04T17:0${i}:00`));
    assert.equal(run(fewer).out.anomalies.length, 0);
  });

  it("follows Settings: log-only guest cards are never flagged", () => {
    const e = ev("205", "2026-08-02T02:30:00");
    const settings = { ...defaultSettings, cardRules: { ...defaultSettings.cardRules, GUEST: "log-only" as const } };
    assert.equal(run([e], settings).verdict(e)?.audit, "normal");
  });

  it("only judges the dates both reports cover", () => {
    const outside = ev("201", "2026-09-30T12:00:00");
    const inside = ev("201", "2026-08-02T12:00:00");
    const { out, verdict } = run([outside, inside]);
    assert.equal(verdict(outside), undefined);
    // Later of the two starts (first door event), earlier of the two ends (last checkout).
    assert.deepEqual(out.period, { from: "2026-08-02", to: "2026-08-05" });
  });

  it("refuses reports with no overlapping dates", () => {
    assert.throws(() => run([ev("201", "2025-01-01T12:00:00")]), AnalysisError);
  });
});
