"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { can } from "@/lib/auth/roles";
import type { ActionResult } from "./actions";
import { AiUnavailable, enrichAudit, OLLAMA_MODEL, writeSummary } from "./ai";
import { requireUser } from "./auth";
import { collections } from "./db";

const AUDIT_ID = /^AUD-\d{4}-\d{3,}$/;

/** "Regenerate summary" on the results page: a fresh AI-written executive summary. */
export async function regenerateSummary(
  auditId: string
): Promise<ActionResult<{ text: string; confidence: string }>> {
  const user = await requireUser();
  if (!can(user.role, "audits:upload")) return { ok: false, error: "You don't have permission to regenerate the summary." };
  if (typeof auditId !== "string" || !AUDIT_ID.test(auditId)) return { ok: false, error: "Unknown audit." };

  const c = await collections();
  const run = await c.auditRuns.findOne({ _id: auditId, status: "Completed" });
  if (!run?.metrics) return { ok: false, error: "This audit has no results to summarise." };

  try {
    const findings = await c.anomalies.find({ auditId }, { sort: { seq: 1 } }).toArray();
    const text = await writeSummary(run, findings);
    if (!text) {
      return { ok: false, error: "The AI’s wording changed the audit’s numbers, so the rule-based summary was kept. Try again." };
    }
    const confidence = `Rule-based findings · AI wording (${OLLAMA_MODEL()})`;
    await c.auditRuns.updateOne(
      { _id: auditId },
      {
        $set: {
          "metrics.summary.text": text,
          "metrics.summary.ruleText": run.metrics.summary.ruleText ?? run.metrics.summary.text,
          "metrics.summary.confidence": confidence,
        },
      }
    );
    revalidatePath("/", "layout");
    return { ok: true, data: { text, confidence } };
  } catch (err) {
    if (err instanceof AiUnavailable) return { ok: false, error: err.message };
    console.error("[ai] regenerate failed", err);
    return { ok: false, error: "Couldn't regenerate the summary." };
  }
}

/** Retry the AI wording for findings that still have template text. */
export async function retryAiExplanations(auditId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!can(user.role, "audits:upload")) return { ok: false, error: "You don't have permission to do that." };
  if (typeof auditId !== "string" || !AUDIT_ID.test(auditId)) return { ok: false, error: "Unknown audit." };

  const c = await collections();
  const run = await c.auditRuns.findOne({ _id: auditId, status: "Completed" });
  if (!run) return { ok: false, error: "This audit has no results." };
  if (run.ai?.status === "running") return { ok: false, error: "The AI is already writing explanations." };

  await c.auditRuns.updateOne({ _id: auditId }, { $set: { ai: { status: "running", done: 0, total: 0 } } });
  after(async () => {
    await enrichAudit(c, auditId);
    revalidatePath("/", "layout");
  });
  revalidatePath("/upload/results");
  return { ok: true, data: undefined };
}
