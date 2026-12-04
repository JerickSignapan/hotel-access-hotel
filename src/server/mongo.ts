import { MongoClient, type Db, type ObjectId } from "mongodb";

import type { Role } from "@/lib/auth/roles";
import type { ImportKind, ImportReport } from "@/lib/import/report";
import type { AuditRun } from "@/lib/mock-data/audits";
import type { AppSettings } from "@/lib/settings";
import type { AccessLogEntry, Anomaly, Reservation } from "@/lib/types";

/**
 * MongoDB connection shared by the app (via src/server/db.ts) and CLI scripts.
 * No "server-only" import here so `tsx` scripts can use it.
 */

/* ---------- Auth ---------- */

export interface UserDoc {
  _id: ObjectId;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  active: boolean;
  failedLogins: number;
  lockedUntil: Date | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  /** Set when an administrator issued a temporary password. */
  mustChangePassword?: boolean;
}

export interface SessionDoc {
  _id: ObjectId;
  /** SHA-256 of the cookie token — the raw token is never stored. */
  tokenHash: string;
  userId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
  userAgent: string | null;
}

/* ---------- Audit data ---------- */

export interface AnomalyDoc extends Omit<Anomaly, "id" | "investigator" | "investigatorId"> {
  _id: string;
  auditId: string;
  /** Display order from the analysis (risk, then detection order). */
  seq: number;
  investigator: { id: string; name: string } | null;
  updatedAt: Date;
  /** The engine's template wording, kept once the AI has rewritten `explanation`. */
  ruleExplanation?: string;
}

export interface AccessEventDoc extends Omit<AccessLogEntry, "id"> {
  _id: string;
  auditId: string;
}

export interface ReservationDoc extends Omit<Reservation, "id"> {
  _id: string;
  auditId: string;
  /** Row order from the uploaded reservation report. */
  seq: number;
  roomTypes?: string;
}

export interface AuditMetrics {
  kpis: {
    id: string;
    value: string;
    label: string;
    tone: "teal" | "orange" | "red" | "navy";
    chip: { text: string; tone: "neutral" | "orange" | "red" };
    trend: number[];
  }[];
  hourlyByDay: Record<string, number[]>;
  roomRisk: { room: string; flaggedEvents: number; risk: "high" | "medium" | "low" }[];
  stats: { label: string; value: string; tone?: "ok" | "high" | "medium" | "low" }[];
  summary: { text: string; confidence: string; ruleText?: string };
  period: string;
}

export interface AuditRunDoc extends Omit<AuditRun, "id"> {
  _id: string;
  /** True when findings/events for this run are stored (only the latest in the sample). */
  hasData: boolean;
  metrics?: AuditMetrics;
  /** Dates the engine analysed ("YYYY-MM-DD"), i.e. the overlap of both reports. */
  period?: { from: string; to: string };
  /** Validation results of the uploaded files (draft and submitted real uploads). */
  uploads?: Partial<Record<ImportKind, ImportReport>>;
  createdAt?: Date;
}

export interface NoteDoc {
  _id: ObjectId;
  anomalyId: string;
  authorId: string | null;
  author: string;
  text: string;
  createdAt: Date;
}

export interface SettingsDoc extends AppSettings {
  _id: "hotel";
  updatedAt: Date;
  updatedBy: string;
}

export interface TrailDoc {
  _id: ObjectId;
  entity: "anomaly" | "settings" | "user" | "audit";
  entityId: string;
  /** Human-readable, e.g. "Status set to Resolved". */
  text: string;
  userId: string;
  userName: string;
  at: Date;
}

export interface ExportDoc {
  _id: ObjectId;
  filename: string;
  scope: string | null;
  userId: string | null;
  userName: string;
  at: Date;
}

/* ---------- Connection ---------- */

type Cache = { client: MongoClient | null; promise: Promise<MongoClient> | null; indexed: boolean };
const g = globalThis as typeof globalThis & { __mongo?: Cache };
const cache: Cache = (g.__mongo ??= { client: null, promise: null, indexed: false });

function config() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB;
  if (!uri || !dbName) {
    throw new Error("MONGODB_URI and MONGODB_DB must be set (see .env.example).");
  }
  return { uri, dbName };
}

export async function connect(): Promise<Db> {
  const { uri, dbName } = config();
  if (!cache.promise) {
    cache.promise = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }).connect();
    cache.promise.catch(() => {
      cache.promise = null; // allow a retry after a failed connect
    });
  }
  cache.client = await cache.promise;
  const db = cache.client.db(dbName);
  if (!cache.indexed) {
    await ensureIndexes(db);
    cache.indexed = true;
  }
  return db;
}

export async function ensureIndexes(db: Db) {
  await db.collection<UserDoc>("users").createIndex({ email: 1 }, { unique: true });
  await db.collection<SessionDoc>("sessions").createIndex({ tokenHash: 1 }, { unique: true });
  // MongoDB deletes sessions automatically once expiresAt passes.
  await db.collection<SessionDoc>("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  await db.collection<AnomalyDoc>("anomalies").createIndex({ auditId: 1, status: 1 });
  await db.collection<AccessEventDoc>("accessEvents").createIndex({ auditId: 1, openTime: -1 });
  await db.collection<AccessEventDoc>("accessEvents").createIndex({ auditId: 1, room: 1 });
  await db.collection<ReservationDoc>("reservations").createIndex({ auditId: 1, rooms: 1 });
  await db.collection<AuditRunDoc>("auditRuns").createIndex({ uploadedAt: -1 });
  await db.collection<NoteDoc>("notes").createIndex({ anomalyId: 1, createdAt: 1 });
  await db.collection<TrailDoc>("auditTrail").createIndex({ entity: 1, entityId: 1, at: -1 });
  await db.collection<ExportDoc>("exports").createIndex({ at: -1 });
}

export async function disconnect() {
  await cache.client?.close();
  cache.client = null;
  cache.promise = null;
  cache.indexed = false;
}

/** Typed collection handles. */
export function collectionsOf(db: Db) {
  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    anomalies: db.collection<AnomalyDoc>("anomalies"),
    accessEvents: db.collection<AccessEventDoc>("accessEvents"),
    reservations: db.collection<ReservationDoc>("reservations"),
    auditRuns: db.collection<AuditRunDoc>("auditRuns"),
    notes: db.collection<NoteDoc>("notes"),
    settings: db.collection<SettingsDoc>("settings"),
    auditTrail: db.collection<TrailDoc>("auditTrail"),
    exports: db.collection<ExportDoc>("exports"),
  };
}
