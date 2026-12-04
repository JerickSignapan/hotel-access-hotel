"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { can } from "@/lib/auth/roles";
import { formatDateInZone, localIsoInZone } from "@/lib/format";
import { parseDoorlock } from "@/lib/import/doorlock";
import { overlapOf, rangeLabel, sizeLabel, type ImportKind, type ImportReport } from "@/lib/import/report";
import { parseReservations } from "@/lib/import/reservations";
import { ImportError } from "@/lib/import/sheet";
import type { ActionResult } from "./actions";
import { enrichAudit } from "./ai";
import { analyseAudit } from "./analysis";
import { purgeExpiredAudits } from "./audit-data";
import { requireUser } from "./auth";
import { collections } from "./db";
import type { AccessEventDoc, AuditRunDoc, ReservationDoc } from "./mongo";
import { getSettings } from "./repo";

const MAX_BYTES = 25 * 1024 * 1024;
const ALLOWED = /\.(xlsx|xls|csv)$/i;
const CHUNK = 5000;

async function uploader() {
  const user = await requireUser();
  return can(user.role, "audits:upload") ? user : null;
}

/** Next audit id for the hotel's current year, e.g. AUD-2026-032. */
async function nextAuditId(year: string) {
  const { auditRuns } = await collections();
  const docs = await auditRuns
    .find({ _id: { $regex: `^AUD-${year}-\\d+$` } }, { projection: { _id: 1 } })
    .toArray();
  const max = docs.reduce((m, d) => Math.max(m, Number(d._id.split("-")[2])), 0);
  return `AUD-${year}-${String(max + 1).padStart(3, "0")}`;
}

async function getOrCreateDraft(userName: string, timezone: string): Promise<AuditRunDoc> {
  const { auditRuns } = await collections();
  const existing = await auditRuns.findOne({ status: "Draft" });
  if (existing) return existing;

  const now = new Date();
  const local = localIsoInZone(now, timezone);
  for (let attempt = 0; attempt < 3; attempt++) {
    const doc: AuditRunDoc = {
      _id: await nextAuditId(local.slice(0, 4)),
      status: "Draft",
      hasData: false,
      uploadedAt: local,
      uploadedBy: userName,
      doorlockReport: { name: "", sizeLabel: "" },
      reservationReport: { name: "", sizeLabel: "" },
      uploads: {},
      createdAt: now,
    };
    try {
      await auditRuns.insertOne(doc);
      return doc;
    } catch (err) {
      // Another upload created the same id a moment ago — reuse its draft or try the next id.
      const raced = await auditRuns.findOne({ status: "Draft" });
      if (raced) return raced;
      if (attempt === 2) throw err;
    }
  }
  throw new Error("Couldn't create an audit session.");
}

async function clearRows(auditId: string, kind: ImportKind) {
  const { accessEvents, reservations } = await collections();
  if (kind === "doorlock") await accessEvents.deleteMany({ auditId });
  else await reservations.deleteMany({ auditId });
}

export async function uploadReport(
  form: FormData
): Promise<ActionResult<{ auditId: string; report: ImportReport }>> {
  const user = await uploader();
  if (!user) return { ok: false, error: "You don't have permission to upload reports." };

  const kind = form.get("kind");
  const file = form.get("file");
  if (kind !== "doorlock" && kind !== "reservation") return { ok: false, error: "Unknown report type." };
  if (!(file instanceof File)) return { ok: false, error: "Choose a file to upload." };
  if (!ALLOWED.test(file.name)) return { ok: false, error: "Upload an Excel (.xlsx, .xls) or CSV file." };
  if (file.size === 0) return { ok: false, error: "That file is empty." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Files must be 25 MB or smaller." };

  const settings = await getSettings();
  const data = new Uint8Array(await file.arrayBuffer());

  let parsed:
    | { report: Omit<ImportReport, "fileName" | "sizeLabel" | "uploadedAt" | "uploadedBy">; rows: unknown[] }
    | null = null;
  try {
    if (kind === "doorlock") {
      const r = parseDoorlock(data, settings.authorisedHolders);
      parsed = { report: r.report, rows: r.events };
    } else {
      const r = parseReservations(data, {
        checkIn: settings.standardCheckIn,
        checkOut: settings.standardCheckout,
      });
      parsed = { report: r.report, rows: r.reservations };
    }
  } catch (err) {
    const message =
      err instanceof ImportError
        ? err.message
        : "Couldn't read this file. Make sure it's the original Excel or CSV export.";
    if (!(err instanceof ImportError)) console.error("[upload] parse failed", err);
    parsed = {
      rows: [],
      report: { kind, status: "error", error: message, checks: [], columnsUsed: [], preview: { headers: [], rows: [] }, rowsKept: 0, range: null, rooms: [] },
    };
  }

  const report: ImportReport = {
    ...parsed.report,
    fileName: file.name.slice(0, 200),
    sizeLabel: sizeLabel(file.size),
    uploadedAt: formatDateInZone(new Date(), settings.timezone),
    uploadedBy: user.name,
  };

  const draft = await getOrCreateDraft(user.name, settings.timezone);
  await clearRows(draft._id, kind);

  if (report.status === "ready") {
    const { accessEvents, reservations } = await collections();
    if (kind === "doorlock") {
      const docs = (parsed.rows as Omit<AccessEventDoc, "_id" | "auditId">[]).map((e, i) => ({
        ...e,
        _id: `${draft._id}:E${i + 1}`,
        auditId: draft._id,
      }));
      for (let i = 0; i < docs.length; i += CHUNK) await accessEvents.insertMany(docs.slice(i, i + CHUNK), { ordered: false });
    } else {
      const docs = (parsed.rows as Omit<ReservationDoc, "_id" | "auditId" | "seq">[]).map((r, i) => ({
        ...r,
        _id: `${draft._id}:R${i + 1}`,
        auditId: draft._id,
        seq: i,
      }));
      for (let i = 0; i < docs.length; i += CHUNK) await reservations.insertMany(docs.slice(i, i + CHUNK), { ordered: false });
    }
  }

  const { auditRuns } = await collections();
  await auditRuns.updateOne(
    { _id: draft._id },
    {
      $set: {
        [`uploads.${kind}`]: report,
        [kind === "doorlock" ? "doorlockReport" : "reservationReport"]: {
          name: report.fileName,
          sizeLabel: report.sizeLabel,
        },
      },
    }
  );

  revalidatePath("/upload");
  return { ok: true, data: { auditId: draft._id, report } };
}

export async function removeReport(kind: ImportKind): Promise<ActionResult> {
  const user = await uploader();
  if (!user) return { ok: false, error: "You don't have permission to change uploads." };
  if (kind !== "doorlock" && kind !== "reservation") return { ok: false, error: "Unknown report type." };

  const { auditRuns } = await collections();
  const draft = await auditRuns.findOne({ status: "Draft" });
  if (!draft) return { ok: true, data: undefined };

  await clearRows(draft._id, kind);
  await auditRuns.updateOne(
    { _id: draft._id },
    {
      $unset: { [`uploads.${kind}`]: "" },
      $set: { [kind === "doorlock" ? "doorlockReport" : "reservationReport"]: { name: "", sizeLabel: "" } },
    }
  );
  revalidatePath("/upload");
  return { ok: true, data: undefined };
}

/** Submit the draft (both files must be valid), then run the detection engine. */
export async function submitAudit(): Promise<ActionResult<{ auditId: string; completed: boolean; error?: string }>> {
  const user = await uploader();
  if (!user) return { ok: false, error: "You don't have permission to run audits." };

  const { auditRuns } = await collections();
  const draft = await auditRuns.findOne({ status: "Draft" });
  const door = draft?.uploads?.doorlock;
  const res = draft?.uploads?.reservation;
  if (!draft || door?.status !== "ready" || res?.status !== "ready") {
    return { ok: false, error: "Upload and validate both reports first." };
  }

  const settings = await getSettings();
  const overlap = overlapOf(door, res);
  const update = await auditRuns.updateOne(
    { _id: draft._id, status: "Draft" },
    {
      $set: {
        status: "Awaiting analysis",
        uploadedAt: localIsoInZone(new Date(), settings.timezone),
        uploadedBy: user.name,
        imported: {
          doorEvents: door.rowsKept,
          reservations: res.rowsKept,
          rooms: new Set([...door.rooms, ...res.rooms]).size,
          period: overlap?.period ? rangeLabel(overlap.period.from, overlap.period.to) : "No overlapping dates",
        },
      },
    }
  );
  if (update.matchedCount === 0) return { ok: false, error: "This audit was already submitted." };

  const c = await collections();
  const analysis = await analyseAudit(c, draft._id);
  // AI wording runs after the response so the user sees findings straight away.
  after(async () => {
    // Retention first (cheap), then the AI wording for the new audit.
    await purgeExpiredAudits(c, settings.retentionDays).catch((err) => console.error("[retention]", err));
    if (analysis.ok) await enrichAudit(c, draft._id);
    revalidatePath("/", "layout");
  });

  revalidatePath("/", "layout");
  return {
    ok: true,
    data: analysis.ok
      ? { auditId: draft._id, completed: true }
      : { auditId: draft._id, completed: false, error: analysis.error },
  };
}
