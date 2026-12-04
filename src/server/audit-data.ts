/**
 * Deleting audits and enforcing the retention period.
 * No "server-only" import so the maintenance script can use it.
 */
import type { collectionsOf } from "./mongo";

type Collections = ReturnType<typeof collectionsOf>;

/** Remove an audit run with its door events, reservations, findings, notes and finding history. */
export async function deleteAuditData(c: Collections, auditId: string) {
  const anomalyIds = (await c.anomalies.find({ auditId }, { projection: { _id: 1 } }).toArray()).map((a) => a._id);
  return {
    notes: (await c.notes.deleteMany({ anomalyId: { $in: anomalyIds } })).deletedCount,
    trail: (await c.auditTrail.deleteMany({ entity: "anomaly", entityId: { $in: anomalyIds } })).deletedCount,
    anomalies: (await c.anomalies.deleteMany({ auditId })).deletedCount,
    accessEvents: (await c.accessEvents.deleteMany({ auditId })).deletedCount,
    reservations: (await c.reservations.deleteMany({ auditId })).deletedCount,
    run: (await c.auditRuns.deleteOne({ _id: auditId })).deletedCount,
  };
}

/**
 * Delete audits older than the retention period (Settings → retentionDays; 0 = keep forever).
 * Age is counted from when the audit was uploaded. Drafts in progress are left alone.
 */
export async function purgeExpiredAudits(c: Collections, retentionDays: number, now = new Date()) {
  if (!retentionDays || retentionDays <= 0) return [];
  const cutoff = new Date(now.getTime() - retentionDays * 86_400_000);
  const expired = await c.auditRuns
    .find({ status: { $ne: "Draft" }, createdAt: { $lt: cutoff } }, { projection: { _id: 1 } })
    .toArray();
  for (const run of expired) await deleteAuditData(c, run._id);
  return expired.map((r) => r._id);
}
