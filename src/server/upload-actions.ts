"use server";

import { createHash } from "node:crypto";
import { MongoBulkWriteError } from "mongodb";
import { revalidatePath } from "next/cache";
import { after } from "next/server";

import { can } from "@/lib/auth/roles";
import { formatDateInZone, localIsoInZone } from "@/lib/format";
import { parseDoorlock } from "@/lib/import/doorlock";
import {
  overlapOf,
  plural,
  rangeLabel,
  sizeLabel,
  sortRooms,
  type ImportedFile,
  type ImportKind,
  type ImportReport,
} from "@/lib/import/report";
import type { ValidationCheck } from "@/lib/types";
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

/** Stable id for a door event, so the same event in two files is stored once. */
function eventId(auditId: string, e: Omit<AccessEventDoc, "_id" | "auditId">) {
  const key = [e.room, e.cardType, e.holderRaw ?? e.holder, e.openWay, e.openTime].join("|");
  return `${auditId}:E${createHash("sha1").update(key).digest("hex").slice(0, 20)}`;
}

/** Insert, skipping ids already there; returns how many were new. */
async function insertNew(docs: AccessEventDoc[]) {
  const { accessEvents } = await collections();
  let added = 0;
  for (let i = 0; i < docs.length; i += CHUNK) {
    const chunk = docs.slice(i, i + CHUNK);
    try {
      added += (await accessEvents.insertMany(chunk, { ordered: false })).insertedCount;
    } catch (err) {
      if (!(err instanceof MongoBulkWriteError)) throw err;
      const errors = Array.isArray(err.writeErrors) ? err.writeErrors : [err.writeErrors];
      if (errors.some((w) => w.code !== 11000)) throw err;
      added += err.insertedCount;
    }
  }
  return added;
}

/** Summary of all doorlock files in the draft, from what is stored. */
async function combinedDoorlockReport(
  auditId: string,
  files: ImportedFile[],
  base: ImportReport,
  crossFileDuplicates: number
): Promise<ImportReport> {
  const { accessEvents } = await collections();
  const [count, rooms, first, last] = await Promise.all([
    accessEvents.countDocuments({ auditId }),
    accessEvents.distinct("room", { auditId }),
    accessEvents.findOne({ auditId }, { sort: { openTime: 1 }, projection: { openTime: 1 } }),
    accessEvents.findOne({ auditId }, { sort: { openTime: -1 }, projection: { openTime: 1 } }),
  ]);
  const ok = files.filter((f) => f.status === "ready");
  const bad = files.filter((f) => f.status === "error");
  const sorted = sortRooms(rooms as string[]);
  const range = first && last ? { from: first.openTime.slice(0, 10), to: last.openTime.slice(0, 10) } : null;
  const roomList = sorted.length > 12 ? `${sorted.slice(0, 12).join(", ")} … ${sorted.at(-1)}` : sorted.join(", ");
  const checks: ValidationCheck[] = [
    {
      label: "Files uploaded",
      value: `${plural(files.length, "file")} · ${ok.length} usable${bad.length ? ` · ${bad.length} could not be read` : ""}`,
      level: bad.length ? "warn" : "ok",
    },
    { label: "Door events", value: count.toLocaleString(), level: count ? "ok" : "error" },
    { label: "Rooms covered", value: `${plural(sorted.length, "room")}${sorted.length ? `: ${roomList}` : ""}`, level: "ok" },
    {
      label: "Duplicate records",
      value: crossFileDuplicates ? `${plural(crossFileDuplicates, "event")} in more than one file — kept once` : "None across files",
      level: "ok",
    },
    ...bad.slice(0, 5).map((f) => ({ label: `Skipped: ${f.name}`, value: f.error ?? "Could not be read", level: "warn" as const })),
    ...(range ? [{ label: "Period covered", value: rangeLabel(range.from, range.to), level: "ok" as const }] : []),
  ];
  const bytes = files.reduce((s, f) => s + f.bytes, 0);
  return {
    ...base,
    kind: "doorlock",
    status: count ? "ready" : "error",
    error: count ? null : (bad[0]?.error ?? "No usable door events were found in these files."),
    fileName: files.length === 1 ? files[0].name : `${files.length} doorlock files`,
    sizeLabel: sizeLabel(bytes),
    checks,
    rowsKept: count,
    range,
    rooms: sorted,
    files,
    crossFileDuplicates,
  };
}

/**
 * Upload one report file into the draft audit.
 * Doorlock exports can come one file per room: send each with mode "append" after the
 * first ("replace") and they are merged, with events that appear in two files kept once.
 */
export async function uploadReport(
  form: FormData
): Promise<ActionResult<{ auditId: string; report: ImportReport }>> {
  const user = await uploader();
  if (!user) return { ok: false, error: "You don't have permission to upload reports." };

  const kind = form.get("kind");
  const file = form.get("file");
  const append = form.get("mode") === "append";
  if (kind !== "doorlock" && kind !== "reservation") return { ok: false, error: "Unknown report type." };
  if (append && kind !== "doorlock") return { ok: false, error: "Only doorlock reports can be combined from several files." };
  if (!(file instanceof File)) return { ok: false, error: "Choose a file to upload." };
  if (!ALLOWED.test(file.name)) return { ok: false, error: `${file.name}: upload an Excel (.xlsx, .xls) or CSV file.` };
  if (file.size === 0) return { ok: false, error: `${file.name} is empty.` };
  if (file.size > MAX_BYTES) return { ok: false, error: `${file.name}: files must be 25 MB or smaller.` };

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
      const r = parseReservations(
        data,
        { checkIn: settings.standardCheckIn, checkOut: settings.standardCheckout },
        localIsoInZone(new Date(), settings.timezone).slice(0, 10)
      );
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

  let report: ImportReport = {
    ...parsed.report,
    fileName: file.name.slice(0, 200),
    sizeLabel: sizeLabel(file.size),
    uploadedAt: formatDateInZone(new Date(), settings.timezone),
    uploadedBy: user.name,
  };

  const draft = await getOrCreateDraft(user.name, settings.timezone);
  const previous = append ? draft.uploads?.doorlock : undefined;
  if (!previous) await clearRows(draft._id, kind);

  const { reservations } = await collections();
  if (kind === "doorlock") {
    const docs = (parsed.rows as Omit<AccessEventDoc, "_id" | "auditId">[]).map((e) => ({
      ...e,
      _id: eventId(draft._id, e),
      auditId: draft._id,
    }));
    const added = report.status === "ready" ? await insertNew(docs) : 0;
    const entry: ImportedFile = {
      name: report.fileName,
      bytes: file.size,
      status: report.status,
      error: report.error,
      added,
      rooms: report.rooms,
      range: report.range,
    };
    if (previous) {
      // Same file name uploaded again replaces its entry; its events were already de-duplicated.
      const files = [...(previous.files ?? [fileEntryOf(previous)]).filter((f) => f.name !== entry.name), entry];
      const dupes = (previous.crossFileDuplicates ?? 0) + (report.status === "ready" ? docs.length - added : 0);
      const base = previous.status === "ready" ? previous : report;
      report = await combinedDoorlockReport(draft._id, files, { ...base, uploadedAt: report.uploadedAt, uploadedBy: user.name, columnsUsed: [...new Set([...previous.columnsUsed, ...report.columnsUsed])] }, dupes);
    } else {
      report = { ...report, files: [entry], crossFileDuplicates: 0 };
    }
  } else if (report.status === "ready") {
    const docs = (parsed.rows as Omit<ReservationDoc, "_id" | "auditId" | "seq">[]).map((r, i) => ({
      ...r,
      _id: `${draft._id}:R${i + 1}`,
      auditId: draft._id,
      seq: i,
    }));
    for (let i = 0; i < docs.length; i += CHUNK) await reservations.insertMany(docs.slice(i, i + CHUNK), { ordered: false });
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

/** A report saved before multi-file uploads existed, as one file entry. */
function fileEntryOf(r: ImportReport): ImportedFile {
  return { name: r.fileName, bytes: 0, status: r.status, error: r.error, added: r.rowsKept, rooms: r.rooms, range: r.range };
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
