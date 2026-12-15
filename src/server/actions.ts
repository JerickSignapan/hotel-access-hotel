"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";

import { reviewStatusLabels } from "@/lib/anomaly-query";
import { shortName, type Permission, type SessionUser } from "@/lib/auth/roles";
import { formatDateInZone } from "@/lib/format";
import {
  aiExplainRiskLabels,
  cardRuleLabels,
  defaultSettings,
  normaliseHolder,
  timezones,
  validateSettings,
  type AiExplainRisk,
  type AppSettings,
  type CardRule,
  type Sensitivity,
} from "@/lib/settings";
import type { CardType, InvestigationNote, ReviewStatus, TrailEntry } from "@/lib/types";
import { requirePermission } from "./auth";
import { collections } from "./db";
import { getSettings } from "./repo";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const MAX_IDS = 500;
const MAX_NOTE = 2000;

async function guard(permission: Permission): Promise<SessionUser | string> {
  try {
    return await requirePermission(permission);
  } catch (err) {
    return err instanceof Error ? err.message : "Not allowed.";
  }
}

function cleanIds(ids: unknown): string[] | null {
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > MAX_IDS) return null;
  const out = ids.filter((id): id is string => typeof id === "string" && /^[A-Z0-9-]{3,40}$/.test(id));
  return out.length === ids.length ? out : null;
}

async function trail(
  user: SessionUser,
  entity: "anomaly" | "settings",
  entityIds: string[],
  text: string
): Promise<TrailEntry> {
  const { auditTrail } = await collections();
  const at = new Date();
  await auditTrail.insertMany(
    entityIds.map((entityId) => ({
      _id: new ObjectId(),
      entity,
      entityId,
      text,
      userId: user.id,
      userName: user.name,
      at,
    }))
  );
  const { timezone } = await getSettings();
  return { text: `${text} by ${user.name}`, at: formatDateInZone(at, timezone) };
}

/* ---------- Findings ---------- */

export async function setAnomalyStatus(
  ids: string[],
  status: ReviewStatus
): Promise<ActionResult<TrailEntry>> {
  const user = await guard("findings:review");
  if (typeof user === "string") return { ok: false, error: user };
  const clean = cleanIds(ids);
  if (!clean) return { ok: false, error: "Invalid selection." };
  if (!(status in reviewStatusLabels)) return { ok: false, error: "Unknown status." };

  const { anomalies } = await collections();
  const res = await anomalies.updateMany(
    { _id: { $in: clean } },
    { $set: { status, updatedAt: new Date() } }
  );
  if (res.matchedCount === 0) return { ok: false, error: "Finding not found." };

  const entry = await trail(user, "anomaly", clean, `Status set to ${reviewStatusLabels[status]}`);
  revalidatePath("/", "layout");
  return { ok: true, data: entry };
}

export async function assignInvestigator(
  ids: string[],
  investigatorId: string | null
): Promise<ActionResult<TrailEntry>> {
  const user = await guard("findings:review");
  if (typeof user === "string") return { ok: false, error: user };
  const clean = cleanIds(ids);
  if (!clean) return { ok: false, error: "Invalid selection." };

  const { users, anomalies } = await collections();
  let investigator: { id: string; name: string } | null = null;
  if (investigatorId !== null) {
    if (!ObjectId.isValid(investigatorId)) return { ok: false, error: "Unknown investigator." };
    const u = await users.findOne({
      _id: new ObjectId(investigatorId),
      active: true,
      role: { $in: ["admin", "investigator"] },
    });
    if (!u) return { ok: false, error: "That person can't be assigned." };
    investigator = { id: u._id.toHexString(), name: u.name };
  }

  const res = await anomalies.updateMany(
    { _id: { $in: clean } },
    { $set: { investigator, updatedAt: new Date() } }
  );
  if (res.matchedCount === 0) return { ok: false, error: "Finding not found." };

  const entry = await trail(
    user,
    "anomaly",
    clean,
    investigator ? `Assigned to ${investigator.name}` : "Unassigned"
  );
  revalidatePath("/", "layout");
  return { ok: true, data: entry };
}

export async function addNote(
  anomalyId: string,
  text: string
): Promise<ActionResult<InvestigationNote>> {
  const user = await guard("notes:write");
  if (typeof user === "string") return { ok: false, error: user };
  const clean = cleanIds([anomalyId]);
  const body = typeof text === "string" ? text.trim() : "";
  if (!clean) return { ok: false, error: "Unknown finding." };
  if (!body) return { ok: false, error: "Write a note first." };
  if (body.length > MAX_NOTE) return { ok: false, error: `Notes are limited to ${MAX_NOTE} characters.` };

  const { anomalies, notes } = await collections();
  if (!(await anomalies.findOne({ _id: anomalyId }, { projection: { _id: 1 } }))) {
    return { ok: false, error: "Unknown finding." };
  }

  const doc = {
    _id: new ObjectId(),
    anomalyId,
    authorId: user.id,
    author: user.name,
    text: body,
    createdAt: new Date(),
  };
  await notes.insertOne(doc);
  revalidatePath("/", "layout");
  const { timezone } = await getSettings();
  return {
    ok: true,
    data: {
      id: doc._id.toHexString(),
      anomalyId,
      author: doc.author,
      at: formatDateInZone(doc.createdAt, timezone),
      text: body,
    },
  };
}

/* ---------- Settings ---------- */

const CARD_TYPES: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];
const SENSITIVITY: Sensitivity[] = ["low", "balanced", "high"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Rebuild settings from untrusted input, keeping only known fields and values. */
function sanitizeSettings(input: unknown): AppSettings | null {
  if (!input || typeof input !== "object") return null;
  const s = input as Record<string, unknown>;
  const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const int = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : NaN);
  const time = (v: unknown) => (typeof v === "string" && TIME.test(v) ? v : "");
  const sens = (v: unknown): Sensitivity => (SENSITIVITY.includes(v as Sensitivity) ? (v as Sensitivity) : "balanced");
  const rules = (s.cardRules ?? {}) as Record<string, unknown>;
  const ai = (s.ai ?? {}) as Record<string, unknown>;

  return {
    hotelName: str(s.hotelName),
    property: str(s.property),
    timezone: timezones.some((t) => t.value === s.timezone) ? (s.timezone as string) : defaultSettings.timezone,
    standardCheckIn: time(s.standardCheckIn),
    standardCheckout: time(s.standardCheckout),
    graceMinutes: int(s.graceMinutes),
    earlyArrivalHours: s.earlyArrivalHours === undefined ? defaultSettings.earlyArrivalHours : int(s.earlyArrivalHours),
    postCheckoutHighHours: s.postCheckoutHighHours === undefined ? defaultSettings.postCheckoutHighHours : int(s.postCheckoutHighHours),
    unusualFrom: time(s.unusualFrom),
    unusualTo: time(s.unusualTo),
    repeatThreshold: int(s.repeatThreshold),
    repeatWindowMinutes: int(s.repeatWindowMinutes),
    riskSensitivity: sens(s.riskSensitivity),
    cardRules: Object.fromEntries(
      CARD_TYPES.map((t) => [
        t,
        (rules[t] as string) in cardRuleLabels ? (rules[t] as CardRule) : defaultSettings.cardRules[t],
      ])
    ) as Record<CardType, CardRule>,
    authorisedHolders: Array.isArray(s.authorisedHolders)
      ? [...new Set(s.authorisedHolders.filter((h) => typeof h === "string").map((h) => normaliseHolder(h as string)).filter(Boolean))].slice(0, 100)
      : [],
    retentionDays: s.retentionDays === undefined ? defaultSettings.retentionDays : int(s.retentionDays),
    ai: {
      explanations: ai.explanations === true,
      explainRisk: (ai.explainRisk as string) in aiExplainRiskLabels ? (ai.explainRisk as AiExplainRisk) : "high",
      executiveSummary: ai.executiveSummary === true,
      showConfidence: ai.showConfidence === true,
      sensitivity: sens(ai.sensitivity),
    },
  };
}

export async function saveSettings(input: AppSettings): Promise<ActionResult<{ savedAt: string }>> {
  const user = await guard("settings:manage");
  if (typeof user === "string") return { ok: false, error: user };
  const clean = sanitizeSettings(input);
  if (!clean) return { ok: false, error: "Invalid settings." };
  const errors = validateSettings(clean);
  if (Object.keys(errors).length) {
    return { ok: false, error: Object.values(errors)[0] ?? "Check the highlighted fields." };
  }

  const { settings } = await collections();
  const now = new Date();
  await settings.updateOne(
    { _id: "hotel" },
    { $set: { ...clean, updatedAt: now, updatedBy: user.name } },
    { upsert: true }
  );
  await trail(user, "settings", ["hotel"], "Settings updated");
  revalidatePath("/", "layout");
  return { ok: true, data: { savedAt: formatDateInZone(now, clean.timezone) } };
}

/* ---------- Exports ---------- */

export async function recordExport(
  filename: string,
  scope: string | null
): Promise<ActionResult<{ at: string; by: string }>> {
  const user = await guard("reports:export");
  if (typeof user === "string") return { ok: false, error: user };
  if (typeof filename !== "string" || !/^[\w.-]{1,120}\.(xlsx|pdf|csv)$/.test(filename)) {
    return { ok: false, error: "Invalid file name." };
  }

  const { exports } = await collections();
  const at = new Date();
  await exports.insertOne({
    _id: new ObjectId(),
    filename,
    scope: typeof scope === "string" ? scope.slice(0, 120) : null,
    userId: user.id,
    userName: user.name,
    at,
  });
  const { timezone } = await getSettings();
  return { ok: true, data: { at: formatDateInZone(at, timezone), by: shortName(user.name) } };
}
