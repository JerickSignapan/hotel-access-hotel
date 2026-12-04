/**
 * Runs the detection engine for one submitted audit and stores the results.
 * Takes typed collections (not "server-only") so `npm run audit:run` can use it.
 */
import type { AnyBulkWriteOperation } from "mongodb";

import { AnalysisError, runEngine } from "@/lib/audit/engine";
import { defaultSettings, type AppSettings } from "@/lib/settings";
import type { AccessEventDoc, collectionsOf } from "./mongo";

type Collections = ReturnType<typeof collectionsOf>;

export async function analyseAudit(
  c: Collections,
  auditId: string
): Promise<{ ok: true; anomalies: number } | { ok: false; error: string }> {
  const started = Date.now();
  const run = await c.auditRuns.findOne({ _id: auditId });
  if (!run) return { ok: false, error: `Audit ${auditId} not found.` };

  const settingsDoc = await c.settings.findOne({ _id: "hotel" });
  const settings: AppSettings = settingsDoc
    ? (({ _id, updatedAt, updatedBy, ...rest }) => ({ ...defaultSettings, ...rest }))(settingsDoc)
    : defaultSettings;

  const [events, reservations] = await Promise.all([
    c.accessEvents
      .find({ auditId }, { projection: { room: 1, floor: 1, holder: 1, holderKind: 1, holderRaw: 1, cardType: 1, openTime: 1 } })
      .toArray(),
    c.reservations.find({ auditId }).toArray(),
  ]);

  const previousDoc = await c.auditRuns.findOne(
    { _id: { $ne: auditId }, status: "Completed", hasData: true, uploadedAt: { $lt: run.uploadedAt } },
    { sort: { uploadedAt: -1 } }
  );
  const previous = previousDoc?.result
    ? { records: previousDoc.result.records, anomalies: previousDoc.result.anomalies, high: previousDoc.result.high }
    : null;

  let out;
  try {
    out = runEngine({
      auditId,
      settings,
      previous,
      events: events.map((e) => ({ ...e, id: e._id })),
      reservations: reservations.map((r) => ({ ...r, id: r._id })),
    });
  } catch (err) {
    const error = err instanceof AnalysisError ? err.message : "The analysis stopped unexpectedly. Try again, or contact the administrator.";
    if (!(err instanceof AnalysisError)) console.error("[analysis] engine failed", err);
    await c.auditRuns.updateOne({ _id: auditId }, { $set: { status: "Failed", error }, $unset: { result: "" } });
    return { ok: false, error };
  }

  const now = new Date();
  await c.anomalies.deleteMany({ auditId });
  if (out.anomalies.length) {
    await c.anomalies.insertMany(
      out.anomalies.map(({ id, ...a }, seq) => ({ ...a, _id: id, auditId, seq, investigator: null, updatedAt: now }))
    );
  }

  // Reset every event, then write the verdicts for the analysed period.
  await c.accessEvents.updateMany({ auditId }, { $set: { audit: "pending" }, $unset: { anomalyId: "" } });
  const ops: AnyBulkWriteOperation<AccessEventDoc>[] = [];
  for (const [id, v] of out.verdicts) {
    ops.push({
      updateOne: {
        filter: { _id: id },
        update: v.anomalyId ? { $set: { audit: v.audit, anomalyId: v.anomalyId } } : { $set: { audit: v.audit } },
      },
    });
  }
  for (let i = 0; i < ops.length; i += 5000) await c.accessEvents.bulkWrite(ops.slice(i, i + 5000), { ordered: false });

  await c.auditRuns.updateOne(
    { _id: auditId },
    {
      $set: {
        status: "Completed",
        hasData: true,
        metrics: out.metrics,
        period: out.period,
        result: { ...out.result, durationSeconds: Math.max(1, Math.round((Date.now() - started) / 1000)) },
      },
      $unset: { error: "" },
    }
  );
  return { ok: true, anomalies: out.anomalies.length };
}
