import "server-only";

import { cache } from "react";

import { shortName, type Role } from "@/lib/auth/roles";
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Older findings only have "Dec 3 · 11:35 AM"; rebuild the date using the audit id's year. */
function isoFromDisplay(display: string, auditId: string) {
  const m = /^(\w{3}) (\d{1,2}) · (\d{1,2}):(\d{2}) (AM|PM)$/.exec(display);
  const year = /AUD-(\d{4})/.exec(auditId)?.[1];
  if (!m || !year) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  const hour = (Number(m[3]) % 12) + (m[5] === "PM" ? 12 : 0);
  return `${year}-${pad(MONTHS.indexOf(m[1]) + 1)}-${pad(Number(m[2]))}T${pad(hour)}:${m[4]}:00`;
}

function toAnomaly(d: AnomalyDoc): Anomaly {
  const { _id, auditId, seq: _s, updatedAt: _u, investigator, ...rest } = d;
  return {
    ...rest,
    accessAtIso: rest.accessAtIso ?? isoFromDisplay(rest.accessAt, auditId),
    id: _id,
    investigator: investigator?.name,
    investigatorId: investigator?.id,
  };
}

function toAuditRun(d: AuditRunDoc): AuditRun {
  const { _id, hasData: _h, metrics: _m, period: _p, ...rest } = d;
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
  /** Analysed dates, "YYYY-MM-DD". */
  period: { from: string; to: string };
}

/** Sample audits have no stored period — use the first and last door event. */
async function periodOf(doc: AuditRunDoc) {
  if (doc.period) return doc.period;
  const { accessEvents } = await collections();
  const [first, last] = await Promise.all([
    accessEvents.findOne({ auditId: doc._id }, { sort: { openTime: 1 }, projection: { openTime: 1 } }),
    accessEvents.findOne({ auditId: doc._id }, { sort: { openTime: -1 }, projection: { openTime: 1 } }),
  ]);
  const fallback = doc.uploadedAt.slice(0, 10);
  return { from: first?.openTime.slice(0, 10) ?? fallback, to: last?.openTime.slice(0, 10) ?? fallback };
}

/**
 * The newest audit run that has stored findings. Real uploads (which have
 * createdAt) win over the design's sample audit, whose dates are made up.
 */
export const getCurrentAudit = cache(async (): Promise<CurrentAudit | null> => {
  const { auditRuns } = await collections();
  const doc = await auditRuns.findOne(
    { hasData: true, status: "Completed" },
    { sort: { createdAt: -1, uploadedAt: -1 } }
  );
  if (!doc?.metrics) return null;
  return { run: toAuditRun(doc), metrics: doc.metrics, period: await periodOf(doc) };
});

/** A specific completed audit (Audit History → View results). */
export async function getAuditById(id: string): Promise<CurrentAudit | null> {
  if (!/^AUD-\d{4}-\d{3,}$/.test(id)) return null;
  const { auditRuns } = await collections();
  const doc = await auditRuns.findOne({ _id: id, hasData: true, status: "Completed" });
  if (!doc?.metrics) return null;
  return { run: toAuditRun(doc), metrics: doc.metrics, period: await periodOf(doc) };
}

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

export interface NotificationItem {
  id: string;
  risk: Anomaly["risk"];
  room: string;
  category: Anomaly["category"];
  accessAt: string;
}

/** Newest audit's findings nobody has looked at yet, riskiest first (header bell). */
export const listNewFindings = cache(async (limit = 8): Promise<NotificationItem[]> => {
  const current = await getCurrentAudit();
  if (!current) return [];
  const { anomalies } = await collections();
  const docs = await anomalies
    .find({ auditId: current.run.id, status: "new" }, { sort: { seq: 1 }, limit, projection: { risk: 1, room: 1, category: 1, accessAt: 1 } })
    .toArray();
  return docs.map((d) => ({ id: d._id, risk: d.risk, room: d.room, category: d.category, accessAt: d.accessAt }));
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

export interface UserRow {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  locked: boolean;
  mustChangePassword: boolean;
  lastLogin: string | null;
}

/** Everyone who can sign in, for the Users page (administrators only). */
export async function listUsers(): Promise<UserRow[]> {
  const [{ users }, settings] = await Promise.all([collections(), getSettings()]);
  const docs = await users.find({}, { sort: { active: -1, name: 1 } }).toArray();
  const now = new Date();
  return docs.map((u) => ({
    id: u._id.toHexString(),
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    locked: Boolean(u.lockedUntil && u.lockedUntil > now),
    mustChangePassword: u.mustChangePassword === true,
    lastLogin: u.lastLoginAt ? formatDateInZone(u.lastLoginAt, settings.timezone) : null,
  }));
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
