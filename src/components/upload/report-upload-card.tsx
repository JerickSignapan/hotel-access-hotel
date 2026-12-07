"use client";

import { useState } from "react";
import { Eye, EyeOff, FilePlus2, FileText, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import type { ImportKind, ImportReport } from "@/lib/import/report";
import { cn } from "@/lib/utils";
import { FileDropzone } from "./file-dropzone";
import { ValidationChecks } from "./validation-checks";

export const reportCopy: Record<ImportKind, { title: string; description: string }> = {
  doorlock: {
    title: "Doorlock Access Report",
    description: "Upload the doorlock export — one file for all rooms, or one file per room (select them all).",
  },
  reservation: {
    title: "Guest Reservation Report",
    description: "Upload the hotel reservation Excel report containing guest stays and room assignments.",
  },
};

export type UploadState =
  | { phase: "empty" }
  | { phase: "uploading"; fileName: string; sizeLabel: string }
  | { phase: "done"; report: ImportReport };

export function ReportUploadCard({
  kind,
  state,
  canUpload,
  busy,
  onFiles,
  onAddFiles,
  onRemove,
}: {
  kind: ImportKind;
  state: UploadState;
  canUpload: boolean;
  busy: boolean;
  onFiles: (files: File[]) => void;
  /** Doorlock: merge more files into what is already uploaded. */
  onAddFiles: (files: File[]) => void;
  onRemove: () => void;
}) {
  const multiple = kind === "doorlock";
  const [showPreview, setShowPreview] = useState(false);
  const copy = reportCopy[kind];
  const report = state.phase === "done" ? state.report : null;
  const ready = report?.status === "ready";

  return (
    <Panel className="flex min-w-0 flex-col p-5">
      <div className="flex items-start gap-3">
        <span className="bg-teal-soft text-teal flex size-10 shrink-0 items-center justify-center rounded-lg">
          <FileText className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-ink text-[17px] leading-snug font-bold">{copy.title}</h2>
          <p className="text-ink-soft mt-0.5 text-[13.5px]">{copy.description}</p>
        </div>
        <StatusPill state={state} />
      </div>

      <div className="mt-5">
        {state.phase === "empty" ? (
          canUpload ? (
            <FileDropzone id={`upload-${kind}`} onFiles={onFiles} multiple={multiple} />
          ) : (
            <p className="bg-surface-muted text-ink-soft rounded-lg px-4 py-6 text-center text-[13.5px]">
              No file uploaded yet.
            </p>
          )
        ) : (
          <FileRow
            name={state.phase === "done" ? state.report.fileName : state.fileName}
            size={state.phase === "done" ? state.report.sizeLabel : state.sizeLabel}
            phase={state.phase === "uploading" ? "uploading" : ready ? "ready" : "error"}
            canRemove={canUpload && !busy && state.phase === "done"}
            onRemove={onRemove}
          />
        )}
      </div>

      {report?.status === "error" && (
        <div className="mt-4 space-y-3">
          <p role="alert" className="bg-risk-high-soft text-risk-high rounded-lg px-4 py-3 text-[13.5px] font-medium">
            {report.error}
          </p>
          {canUpload && <FileDropzone id={`replace-${kind}`} onFiles={onFiles} multiple={multiple} />}
        </div>
      )}

      {ready && report && (
        <>
          <div className="mt-4">
            <ValidationChecks checks={report.checks} />
          </div>

          <div className="mt-4">
            <Button
              variant="outline"
              onClick={() => setShowPreview((v) => !v)}
              aria-expanded={showPreview}
              className="border-input text-ink h-9.5 rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none"
            >
              {showPreview ? <EyeOff /> : <Eye />}
              {showPreview ? "Hide preview" : "Preview data"}
            </Button>
          </div>

          {showPreview && <DataPreview preview={report.preview} />}

          {report.files && report.files.length > 1 && <FilesDisclosure files={report.files} />}

          {multiple && canUpload && !busy && (
            <label className="text-teal mt-4 flex cursor-pointer items-center gap-2 text-[13.5px] font-semibold hover:underline">
              <FilePlus2 className="size-4" />
              Add more doorlock files (other rooms or months)
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) onAddFiles(files);
                  e.target.value = "";
                }}
              />
            </label>
          )}

          <ColumnsDisclosure columns={report.columnsUsed} />
          <p className="text-subtle mt-3 text-[12px]">
            Uploaded by {report.uploadedBy} · {report.uploadedAt}
          </p>
        </>
      )}
    </Panel>
  );
}

function StatusPill({ state }: { state: UploadState }) {
  const map =
    state.phase === "uploading"
      ? { label: "Validating", className: "bg-info-soft text-info", dot: "bg-info animate-pulse" }
      : state.phase === "empty"
        ? { label: "Not uploaded", className: "bg-secondary text-subtle", dot: "bg-subtle" }
        : state.report.status === "ready"
          ? { label: "Ready", className: "bg-ok-soft text-ok", dot: "bg-[#16a34a]" }
          : { label: "Needs attention", className: "bg-risk-high-soft text-risk-high", dot: "bg-risk-high" };

  return (
    <span
      className={cn(
        "flex h-6.5 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-semibold",
        map.className
      )}
    >
      <span className={cn("size-1.5 rounded-full", map.dot)} />
      {map.label}
    </span>
  );
}

function fileExtension(name: string) {
  // "4 doorlock files" (a multi-file upload) → "×4"
  const many = /^(\d+) doorlock files$/.exec(name);
  if (many) return `×${many[1]}`;
  return (name.split(".").pop() ?? "").toUpperCase().slice(0, 4);
}

function FileRow({
  name,
  size,
  phase,
  canRemove,
  onRemove,
}: {
  name: string;
  size: string;
  phase: "uploading" | "ready" | "error";
  canRemove: boolean;
  onRemove: () => void;
}) {
  return (
    <div className="border-hairline rounded-lg border px-3.5 pt-3 pb-3.5">
      <div className="flex items-center gap-3">
        <span className="flex size-8.5 shrink-0 items-center justify-center rounded-md bg-[#e6f5ec] text-[9.5px] font-bold tracking-wide text-[#15803d]">
          {fileExtension(name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-ink truncate text-[13.5px] font-semibold">{name}</p>
          <p className="text-subtle text-[12.5px]">
            {size} ·{" "}
            {phase === "uploading" ? "Uploading and validating…" : phase === "ready" ? "Uploaded and validated" : "Could not be used"}
          </p>
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="border-input text-ink flex size-8.5 shrink-0 items-center justify-center rounded-md border bg-white hover:bg-slate-50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <div className="mt-3 h-1.25 overflow-hidden rounded-full bg-[#e6ebf1]">
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-700 ease-out",
            phase === "uploading" && "w-2/3 animate-pulse bg-[#22c55e]",
            phase === "ready" && "w-full bg-[#22c55e]",
            phase === "error" && "bg-risk-high w-full"
          )}
        />
      </div>
    </div>
  );
}

function DataPreview({ preview }: { preview: ImportReport["preview"] }) {
  return (
    <div className="border-hairline scrollbar-thin mt-3 overflow-x-auto rounded-lg border">
      <table className="w-full text-[12.5px]">
        <thead className="bg-surface-muted text-ink-soft">
          <tr>
            {preview.headers.map((h) => (
              <th key={h} className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {preview.rows.map((row, i) => (
            <tr key={i} className="border-hairline border-t">
              {row.map((c, j) => (
                <td key={j} className="text-ink px-3 py-2 whitespace-nowrap">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-subtle border-hairline border-t px-3 py-2 text-[12px]">
        First {preview.rows.length} rows after clean-up.
      </p>
    </div>
  );
}

function FilesDisclosure({ files }: { files: NonNullable<ImportReport["files"]> }) {
  const bad = files.filter((f) => f.status === "error").length;
  return (
    <details className="group border-hairline mt-4 border-t pt-3.5">
      <summary className="text-ink flex cursor-pointer list-none items-center gap-2 text-[13.5px] font-semibold [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 8 8" className="size-2 transition-transform group-open:rotate-90" aria-hidden>
          <path d="M1 0 L7 4 L1 8 Z" fill="currentColor" />
        </svg>
        Files in this upload ({files.length}
        {bad ? `, ${bad} skipped` : ""})
      </summary>
      <div className="border-hairline scrollbar-thin mt-3 max-h-72 overflow-auto rounded-lg border">
        <table className="w-full text-[12.5px]">
          <thead className="bg-surface-muted text-ink-soft sticky top-0">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">File</th>
              <th className="px-3 py-2 text-left font-semibold">Rooms</th>
              <th className="px-3 py-2 text-right font-semibold">New events</th>
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.name} className="border-hairline border-t">
                <td className="text-ink max-w-56 truncate px-3 py-2" title={f.name}>
                  {f.name}
                </td>
                <td className={cn("px-3 py-2", f.status === "error" ? "text-risk-high" : "text-ink-soft")}>
                  {f.status === "error" ? f.error : f.rooms.join(", ") || "—"}
                </td>
                <td className="text-ink px-3 py-2 text-right tabular-nums">{f.status === "error" ? "—" : f.added.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function ColumnsDisclosure({ columns }: { columns: string[] }) {
  return (
    <details className="group border-hairline mt-4 border-t pt-3.5">
      <summary className="text-ink flex cursor-pointer list-none items-center gap-2 text-[13.5px] font-semibold [&::-webkit-details-marker]:hidden">
        <svg viewBox="0 0 8 8" className="size-2 transition-transform group-open:rotate-90" aria-hidden>
          <path d="M1 0 L7 4 L1 8 Z" fill="currentColor" />
        </svg>
        Columns used for the audit ({columns.length})
      </summary>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        {columns.map((c) => (
          <li key={c} className="bg-secondary text-ink-soft rounded-md px-2 py-1 text-[12px] font-medium">
            {c}
          </li>
        ))}
      </ul>
    </details>
  );
}
