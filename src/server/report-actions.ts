"use server";

import type { Filter } from "mongodb";

import { can } from "@/lib/auth/roles";
import type { ExportScope } from "@/lib/report/report-model";
import type { AccessLogEntry } from "@/lib/types";
import type { ActionResult } from "./actions";
import { requireUser } from "./auth";
import { collections } from "./db";
import type { AccessEventDoc } from "./mongo";
import { getCurrentAudit } from "./repo";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Door events for a report, fetched when Excel/PDF is generated rather than with the
 * page (a year of events is ~50,000 rows). Same scoping as the report model.
 */
export async function loadReportLogs(scope: ExportScope, rooms: string[]): Promise<ActionResult<AccessLogEntry[]>> {
  const user = await requireUser();
  if (!can(user.role, "reports:export")) return { ok: false, error: "Only investigators and administrators can export reports." };
  const current = await getCurrentAudit();
  if (!current) return { ok: false, error: "No audit yet." };

  const auditId = current.run.id;
  let query: Filter<AccessEventDoc>;
  switch (scope?.kind) {
    case "all":
      query = { auditId };
      break;
    case "room":
      query = { auditId, room: String(scope.room).slice(0, 10) };
      break;
    case "date":
      if (!/^\d{4}-\d{2}(-\d{2})?$/.test(scope.date)) return { ok: false, error: "Unknown date." };
      query = { auditId, openTime: { $regex: `^${escape(scope.date)}` } };
      break;
    case "high":
    case "filtered":
      // The rooms of the findings in scope (worked out in the browser from the findings).
      if (!Array.isArray(rooms) || rooms.length > 2000) return { ok: false, error: "Too many rooms." };
      query = { auditId, room: { $in: rooms.filter((r) => typeof r === "string").map((r) => r.slice(0, 10)) } };
      break;
    default:
      return { ok: false, error: "Unknown report scope." };
  }

  const { accessEvents } = await collections();
  const docs = await accessEvents.find(query, { sort: { openTime: -1 } }).toArray();
  return { ok: true, data: docs.map(({ _id, auditId: _a, ...rest }) => ({ ...rest, id: _id })) };
}
