"use server";

import { ObjectId } from "mongodb";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { can, type SessionUser } from "@/lib/auth/roles";
import type { ActionResult } from "./actions";
import { enrichAudit } from "./ai";
import { analyseAudit } from "./analysis";
import { deleteAuditData } from "./audit-data";
import { requireUser } from "./auth";
import { collections } from "./db";

const AUDIT_ID = /^AUD-\d{4}-\d{3,}$/;

async function trail(by: SessionUser, auditId: string, text: string) {
  const { auditTrail } = await collections();
  await auditTrail.insertOne({
    _id: new ObjectId(),
    entity: "audit",
    entityId: auditId,
    text,
    userId: by.id,
    userName: by.name,
    at: new Date(),
  });
}

/**
 * Run the detection engine for a submitted audit (Audit History → Analyse now / Re-analyse).
 * Re-analysing a completed audit replaces its findings, so only administrators may do it.
 */
export async function analyseAuditNow(auditId: string): Promise<ActionResult<{ anomalies: number }>> {
  const user = await requireUser();
  if (typeof auditId !== "string" || !AUDIT_ID.test(auditId)) return { ok: false, error: "Unknown audit." };

  const c = await collections();
  const run = await c.auditRuns.findOne({ _id: auditId });
  if (!run || run.status === "Draft") return { ok: false, error: "Unknown audit." };
  const rerun = run.status === "Completed";
  if (!can(user.role, rerun ? "settings:manage" : "audits:upload")) {
    return { ok: false, error: rerun ? "Only administrators can re-analyse a completed audit." : "You don't have permission to run audits." };
  }
  if (!(await c.accessEvents.countDocuments({ auditId }, { limit: 1 }))) {
    return { ok: false, error: "This audit has no imported door events to analyse." };
  }

  const res = await analyseAudit(c, auditId);
  await trail(user, auditId, rerun ? "Audit re-analysed" : "Audit analysed");
  revalidatePath("/", "layout");
  if (!res.ok) return { ok: false, error: res.error };
  after(async () => {
    await enrichAudit(c, auditId);
    revalidatePath("/", "layout");
  });
  return { ok: true, data: { anomalies: res.anomalies } };
}

/** Permanently delete an audit and everything imported or written for it. Administrators only. */
export async function deleteAudit(auditId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!can(user.role, "settings:manage")) return { ok: false, error: "Only administrators can delete audits." };
  if (typeof auditId !== "string" || !AUDIT_ID.test(auditId)) return { ok: false, error: "Unknown audit." };

  const c = await collections();
  const run = await c.auditRuns.findOne({ _id: auditId }, { projection: { status: 1 } });
  if (!run || run.status === "Draft") return { ok: false, error: "Unknown audit." };

  await deleteAuditData(c, auditId);
  await trail(user, auditId, "Audit deleted");
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}
