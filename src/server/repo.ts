import "server-only";

import { cache } from "react";

import { shortName } from "@/lib/auth/roles";
import { formatDateInZone } from "@/lib/format";
import type { AuditRun } from "@/lib/mock-data/audits";
import { defaultSettings, type AppSettings } from "@/lib/settings";
import type {
  AccessLogEntry,
  Anomaly,
  InvestigationNote,
  Investigator,
  Reservation,
  TrailEntry,
} from "@/lib/types";
import { collections } from "./db";
import type { AnomalyDoc, AuditMetrics, AuditRunDoc, TrailDoc } from "./mongo";

/* ---------- Mappers: DB documents → UI types ---------- */

function toAnomaly(d: AnomalyDoc): Anomaly {
  const { _id, auditId: _a, seq: _s, updatedAt: _u, investigator, ...rest } = d;
  return {
    ...rest,
    id: _id,
    investigator: investigator?.name,
    investigatorId: investigator?.id,
  };
}

function toAuditRun(d: AuditRunDoc): AuditRun {
  const { _id, hasData: _h, metrics: _m, ...rest } = d;
  return { ...rest, id: _id };
}

/* ---------- Settings ---------- */

export const getSettings = cache(async (): Promise<AppSettings> => {
  const { settings } = await collections();
  const doc = await settings.findOne({ _id: "hotel" });
  if (!doc) return defaultSettings;
  const { _id: _i, updatedAt: _u, updatedBy: _b, ...rest } = doc;
  return { ...defaultSettings, ...rest };
});

/* ---------- Audit runs ---------- */

export interface CurrentAudit {
  run: AuditRun;
  metrics: AuditMetrics;
}

/** The newest audit run that has stored findings. */
export const getCurrentAudit = cache(async (): Promise<CurrentAudit | null> => {
  const { auditRuns } = await collections();
  const doc = await auditRuns.findOne(
    { hasData: true, status: "Completed" },
    { sort: { uploadedAt: -1 } }
  );
  if (!doc?.metrics) return null;
  return { run: toAuditRun(doc), metrics: doc.metrics };
});

/** The audit session being prepared on Upload & Analyze, if any. */
export async function getDraftAudit(): Promise<{ id: string; uploads: AuditRunDoc["uploads"] } | null> {
  const { auditRuns } = await collections();
  const doc = await auditRuns.findOne({ status: "Draft" });
  return doc ? { id: doc._id, uploads: doc.uploads ?? {} } : null;
}

export async function listAuditRuns(): Promise<{ runs: AuditRun[]; withResults: string[] }> {
  const { auditRuns } = await collections();
  const docs = await auditRuns.find({ status: { $ne: "Draft" } }, { sort: { uploadedAt: -1 } }).toArray();
  return { runs: docs.map(toAuditRun), withResults: docs.filter((d) => d.hasData).map((d) => d._id) };
}

/* ---------- Findings & evidence ---------- */

export async function listAnomalies(auditId: string): Promise<Anomaly[]> {
  const { anomalies } = await collections();
  const docs = await anomalies.find({ auditId }, { sort: { seq: 1 } }).toArray();
  return docs.map(toAnomaly);
}

export async function getAnomaly(id: string): Promise<Anomaly | null> {
  const { anomalies } = await collections();
  const doc = await anomalies.findOne({ _id: id });
  return doc ? toAnomaly(doc) : null;
}

export const countNewAnomalies = cache(async (): Promise<number> => {
  const current = await getCurrentAudit();
  if (!current) return 0;
  const { anomalies } = await collections();
  return anomalies.countDocuments({ auditId: current.run.id, status: "new" });
});

export async function listAccessEvents(auditId: string): Promise<AccessLogEntry[]> {
  const { accessEvents } = await collections();
  const docs = await accessEvents.find({ auditId }, { sort: { openTime: -1, _id: 1 } }).toArray();
  return docs.map(({ _id, auditId: _a, ...rest }) => ({ ...rest, id: _id }));
}

export async function listRoomEvents(auditId: string, room: string): Promise<AccessLogEntry[]> {
  const { accessEvents } = await collections();
  const docs = await accessEvents.find({ auditId, room }, { sort: { openTime: -1, _id: 1 } }).toArray();
  return docs.map(({ _id, auditId: _a, ...rest }) => ({ ...rest, id: _id }));
}

export async function getReservation(id: string | undefined): Promise<Reservation | undefined> {
  if (!id) return undefined;
  const { reservations } = await collections();
  const doc = await reservations.findOne({ _id: id });
  if (!doc) return undefined;
  const { _id, auditId: _a, seq: _s, ...rest } = doc;
  return { ...rest, id: _id };
}

/** When the audit that produced a finding was run. */
export async function getAnomalyAuditRun(anomalyId: string): Promise<AuditRun | null> {
  const { anomalies, auditRuns } = await collections();
  const a = await anomalies.findOne({ _id: anomalyId }, { projection: { auditId: 1 } });
  if (!a) return null;
  const run = await auditRuns.findOne({ _id: a.auditId });
  return run ? toAuditRun(run) : null;
}

export async function listReservations(auditId: string): Promise<Reservation[]> {
  const { reservations } = await collections();
  const docs = await reservations.find({ auditId }, { sort: { seq: 1 } }).toArray();
  return docs.map(({ _id, auditId: _a, seq: _s, ...rest }) => ({ ...rest, id: _id }));
}

/* ---------- Notes, trail, people ---------- */

export async function listNotes(anomalyIds?: string[]): Promise<InvestigationNote[]> {
  const [{ notes }, settings] = await Promise.all([collections(), getSettings()]);
  const filter = anomalyIds ? { anomalyId: { $in: anomalyIds } } : {};
  const docs = await notes.find(filter, { sort: { createdAt: 1 } }).toArray();
  return docs.map((n) => ({
    id: n._id.toHexString(),
    anomalyId: n.anomalyId,
    author: n.author,
    at: formatDateInZone(n.createdAt, settings.timezone),
    text: n.text,
  }));
}

export async function latestTrail(
  entity: TrailDoc["entity"],
  entityId: string
): Promise<TrailEntry | null> {
  const [{ auditTrail }, settings] = await Promise.all([collections(), getSettings()]);
  const doc = await auditTrail.findOne({ entity, entityId }, { sort: { at: -1 } });
  return doc
    ? { text: `${doc.text} by ${doc.userName}`, at: formatDateInZone(doc.at, settings.timezone) }
    : null;
}

/** Active Administrators and Investigators, for assignment dropdowns. */
export async function listInvestigators(): Promise<Investigator[]> {
  const { users } = await collections();
  const docs = await users
    .find({ active: true, role: { $in: ["admin", "investigator"] } }, { sort: { name: 1 } })
    .toArray();
  return docs.map((u) => ({ id: u._id.toHexString(), name: u.name }));
}

export interface ExportEntry {
  id: string;
  filename: string;
  scope?: string;
  at: string;
  by: string;
}

export async function listExports(limit = 8): Promise<ExportEntry[]> {
  const [{ exports }, settings] = await Promise.all([collections(), getSettings()]);
  const docs = await exports.find({}, { sort: { at: -1 }, limit }).toArray();
  return docs.map((e) => ({
    id: e._id.toHexString(),
    filename: e.filename,
    scope: e.scope ?? undefined,
    at: formatDateInZone(e.at, settings.timezone),
    by: shortName(e.userName),
  }));
}
