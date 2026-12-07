"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import { overlapOf, rangeLabel, sizeLabel, type ImportKind, type ImportReport } from "@/lib/import/report";
import { removeReport, submitAudit, uploadReport } from "@/server/upload-actions";
import { ReportUploadCard, type UploadState } from "./report-upload-card";

const KINDS: ImportKind[] = ["doorlock", "reservation"];

export function UploadWorkspace({
  draftId,
  initialReports,
  canUpload,
}: {
  draftId: string | null;
  initialReports: Partial<Record<ImportKind, ImportReport>>;
  canUpload: boolean;
}) {
  const router = useRouter();
  const [sessionId, setSessionId] = useState(draftId);
  const [states, setStates] = useState<Record<ImportKind, UploadState>>(() => ({
    doorlock: initialReports.doorlock ? { phase: "done", report: initialReports.doorlock } : { phase: "empty" },
    reservation: initialReports.reservation ? { phase: "done", report: initialReports.reservation } : { phase: "empty" },
  }));
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const [, startUpload] = useTransition();

  const report = (k: ImportKind) => (states[k].phase === "done" ? (states[k] as { report: ImportReport }).report : undefined);
  const busy = KINDS.some((k) => states[k].phase === "uploading");
  const allReady = KINDS.every((k) => report(k)?.status === "ready");
  const overlap = overlapOf(report("doorlock"), report("reservation"));

  /**
   * Upload one or more files. Doorlock files are sent one at a time (each under the
   * 25 MB limit): the first replaces what is there unless `add` is set, the rest are merged in.
   */
  function handleFiles(kind: ImportKind, files: File[], add = false) {
    const previous = states[kind];
    const list = kind === "doorlock" ? files : files.slice(0, 1);
    setError(null);
    startUpload(async () => {
      let last: ImportReport | null = null;
      const failed: string[] = [];
      for (const [i, file] of list.entries()) {
        setStates((s) => ({
          ...s,
          [kind]: {
            phase: "uploading",
            fileName: list.length > 1 ? `File ${i + 1} of ${list.length}: ${file.name}` : file.name,
            sizeLabel: sizeLabel(file.size),
          },
        }));
        const form = new FormData();
        form.set("kind", kind);
        form.set("file", file);
        form.set("mode", add || i > 0 ? "append" : "replace");
        try {
          const res = await uploadReport(form);
          if (res.ok) {
            setSessionId(res.data.auditId);
            last = res.data.report;
          } else {
            failed.push(res.error);
          }
        } catch {
          failed.push(`${file.name}: upload failed (check the size, 25 MB max, and your connection).`);
        }
      }
      const done = last;
      setStates((s) => ({ ...s, [kind]: done ? { phase: "done", report: done } : previous }));
      if (failed.length) {
        setError(failed.length === 1 ? failed[0] : `${failed.length} files were not uploaded: ${failed.slice(0, 3).join(" · ")}${failed.length > 3 ? " …" : ""}`);
      }
    });
  }

  function handleRemove(kind: ImportKind) {
    const previous = states[kind];
    setStates((s) => ({ ...s, [kind]: { phase: "empty" } }));
    startUpload(async () => {
      const res = await removeReport(kind);
      if (!res.ok) {
        setStates((s) => ({ ...s, [kind]: previous }));
        setError(res.error);
      }
    });
  }

  function analyze() {
    setError(null);
    startSubmit(async () => {
      const res = await submitAudit();
      // Completed → show the findings; failed analysis → history shows the reason.
      if (res.ok) router.push(res.data.completed ? "/upload/results" : "/audit-history");
      else setError(res.error);
    });
  }

  return (
    <div className="space-y-4.5">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <p className="text-ink-soft max-w-172.5 text-[14.5px] leading-normal">
          Upload the doorlock access report and the guest reservation report. They can be uploaded
          separately; analysis starts once both are validated.
        </p>
        <p className="text-subtle text-[12.5px]">
          {sessionId ? `Audit session ${sessionId} · Draft` : "New audit session"}
        </p>
      </div>

      {error && (
        <p role="alert" className="bg-risk-high-soft text-risk-high rounded-lg px-4 py-3 text-[13.5px] font-medium">
          {error}
        </p>
      )}

      <div className="grid items-start gap-4.5 xl:grid-cols-2">
        {KINDS.map((kind) => (
          <ReportUploadCard
            key={kind}
            kind={kind}
            state={states[kind]}
            canUpload={canUpload}
            busy={busy || submitting}
            onFiles={(f) => handleFiles(kind, f)}
            onAddFiles={(f) => handleFiles(kind, f, true)}
            onRemove={() => handleRemove(kind)}
          />
        ))}
      </div>

      <Panel className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-ink text-[17px] font-bold">Run the AI audit</h2>
          <p className="text-ink-soft mt-1 max-w-160 text-[13.5px] leading-[1.45]">
            {!canUpload
              ? "Only investigators and administrators can upload reports and run audits."
              : allReady
                ? "Both reports are validated. The AI will match door events to reservations and flag anything that needs a human look."
                : "Upload and validate both reports to run the audit."}
          </p>
          {allReady && overlap && <OverlapNote overlap={overlap} />}
        </div>
        {canUpload && (
          <Button
            onClick={analyze}
            disabled={!allReady || busy || submitting}
            className="bg-teal hover:bg-teal-hover h-12 shrink-0 gap-2.5 rounded-lg px-6 text-[15.5px] font-semibold [&_svg:not([class*='size-'])]:size-4.5"
          >
            {submitting ? <Loader2 className="animate-spin" /> : <Sparkles />}
            {submitting ? "Submitting…" : "Analyze reports"}
          </Button>
        )}
      </Panel>
    </div>
  );
}

function OverlapNote({ overlap }: { overlap: NonNullable<ReturnType<typeof overlapOf>> }) {
  const problems = [
    !overlap.period && "The two reports don’t cover any of the same dates.",
    overlap.sharedRooms.length === 0 &&
      "No room in the doorlock report appears in the reservation report, so every guest-card opening would look like vacant-room access.",
  ].filter(Boolean) as string[];

  return (
    <div className="mt-2.5 space-y-1.5 text-[13px]">
      <p className="text-ink-soft">
        <span className="text-ink font-semibold">Overlapping dates:</span>{" "}
        {overlap.period ? rangeLabel(overlap.period.from, overlap.period.to) : "none"} ·{" "}
        <span className="text-ink font-semibold">Rooms in both files:</span> {overlap.sharedRooms.length}
      </p>
      {problems.map((p) => (
        <p key={p} className="text-risk-medium-text flex items-start gap-1.5 font-medium">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
          {p} Check that both exports cover the same rooms and period.
        </p>
      ))}
    </div>
  );
}
