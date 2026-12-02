/**
 * Loads the design's sample audit (AUD-2026-031) into MongoDB.
 * The arrays under src/lib/mock-data are the source; after seeding, the app
 * reads everything from the database.
 */
import { ObjectId, type Db } from "mongodb";

import { accessLogs } from "@/lib/mock-data/access-logs";
import { analysisStats, executiveSummary } from "@/lib/mock-data/analysis";
import { anomalies } from "@/lib/mock-data/anomalies";
import { auditRuns } from "@/lib/mock-data/audits";
import { hourlyActivityByDay, kpis, roomRisk } from "@/lib/mock-data/dashboard";
import { investigationNotes } from "@/lib/mock-data/notes";
import { reservations } from "@/lib/mock-data/reservations";
import { defaultSettings } from "@/lib/settings";
import { collectionsOf } from "@/server/mongo";

const AUDIT_ID = "AUD-2026-031";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 3 · 4:12 PM" (Manila time) → Date. */
function manilaDate(display: string, year = 2026) {
  const m = /^(\w{3}) (\d{1,2}) · (\d{1,2}):(\d{2}) (AM|PM)$/.exec(display);
  if (!m) throw new Error(`Unparseable sample timestamp: ${display}`);
  const [, mon, day, h, min, ap] = m;
  const hour = (Number(h) % 12) + (ap === "PM" ? 12 : 0);
  const pad = (n: number | string) => String(n).padStart(2, "0");
  return new Date(`${year}-${pad(MONTHS.indexOf(mon) + 1)}-${pad(day)}T${pad(hour)}:${min}:00+08:00`);
}

const SAMPLE_COLLECTIONS = [
  "anomalies",
  "accessEvents",
  "reservations",
  "auditRuns",
  "notes",
  "exports",
  "auditTrail",
] as const;

export async function hasSampleData(db: Db) {
  return (await collectionsOf(db).auditRuns.countDocuments()) > 0;
}

export async function clearSampleData(db: Db) {
  for (const name of SAMPLE_COLLECTIONS) await db.collection(name).deleteMany({});
}

export async function loadSampleData(db: Db) {
  const c = collectionsOf(db);
  const now = new Date();

  await c.anomalies.insertMany(
    anomalies.map(({ id, investigator: _i, investigatorId: _iid, ...rest }, seq) => ({
      ...rest,
      _id: id,
      auditId: AUDIT_ID,
      seq,
      investigator: null,
      updatedAt: now,
    }))
  );

  await c.accessEvents.insertMany(
    accessLogs.map(({ id, ...rest }) => ({ ...rest, _id: id, auditId: AUDIT_ID }))
  );

  await c.reservations.insertMany(
    reservations.map(({ id, ...rest }, seq) => ({ ...rest, _id: id, auditId: AUDIT_ID, seq }))
  );

  await c.auditRuns.insertMany(
    auditRuns.map(({ id, ...rest }) => ({
      ...rest,
      _id: id,
      hasData: id === AUDIT_ID,
      metrics:
        id === AUDIT_ID
          ? {
              kpis,
              hourlyByDay: hourlyActivityByDay,
              roomRisk,
              stats: analysisStats,
              summary: { text: executiveSummary.text, confidence: executiveSummary.confidence },
              period: "Dec 1 – Dec 3, 2026",
            }
          : undefined,
    }))
  );

  await c.notes.insertMany(
    investigationNotes.map((n) => ({
      _id: new ObjectId(),
      anomalyId: n.anomalyId,
      authorId: null,
      author: n.author,
      text: n.text,
      createdAt: manilaDate(n.at),
    }))
  );

  await c.exports.insertMany([
    { _id: new ObjectId(), filename: "Audit_AUD-2026-030.pdf", scope: null, userId: null, userName: "Rina Villanueva", at: manilaDate("Nov 30 · 5:12 PM") },
    { _id: new ObjectId(), filename: "Audit_AUD-2026-029.xlsx", scope: null, userId: null, userName: "J. Ramos", at: manilaDate("Nov 27 · 6:40 PM") },
  ]);

  // Settings are only created if missing — never overwrite an admin's changes.
  await c.settings.updateOne(
    { _id: "hotel" },
    { $setOnInsert: { ...defaultSettings, updatedAt: now, updatedBy: "seed" } },
    { upsert: true }
  );

  return {
    anomalies: anomalies.length,
    accessEvents: accessLogs.length,
    reservations: reservations.length,
    auditRuns: auditRuns.length,
    notes: investigationNotes.length,
  };
}
