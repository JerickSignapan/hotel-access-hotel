"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition, type ReactNode } from "react";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { riskColor } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatLongDateTime } from "@/lib/format";
import type { AuditRun, AuditRunStatus } from "@/lib/mock-data/audits";
import { cn } from "@/lib/utils";
import { analyseAuditNow, deleteAudit } from "@/server/audit-actions";

const th =
  "text-ink-soft bg-surface-muted sticky top-0 z-10 h-14 px-3 text-[12.5px] leading-tight font-semibold whitespace-normal";

const COLUMN_COUNT = 10;

export function AuditHistoryTable({
  runs,
  resultLinks,
  canAnalyse = false,
  isAdmin = false,
}: {
  runs: AuditRun[];
  resultLinks: Record<string, string>;
  /** Investigators and admins can analyse audits awaiting analysis. */
  canAnalyse?: boolean;
  /** Only admins can re-analyse completed audits or delete audits. */
  isAdmin?: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <Panel className="overflow-hidden">
      <div className="scrollbar-thin max-h-111.5 overflow-auto">
        <table className="w-full min-w-275 text-[13.5px]">
          <TableHeader className="[&_tr]:border-hairline">
            <TableRow className="hover:bg-transparent">
              <TableHead className={th}>Audit ID</TableHead>
              <TableHead className={th}>Upload date</TableHead>
              <TableHead className={th}>Doorlock report</TableHead>
              <TableHead className={th}>Reservation report</TableHead>
              <TableHead className={th}>Records</TableHead>
              <TableHead className={th}>Anomalies</TableHead>
              <TableHead className={cn(th, "w-13")}>High-risk</TableHead>
              <TableHead className={th}>Status</TableHead>
              <TableHead className={cn(th, "w-22.5")}>Uploaded by</TableHead>
              <TableHead className={cn(th, "pr-4")}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((run) => {
              const open = openId === run.id;
              const r = run.result;
              return (
                <Fragment key={run.id}>
                  <TableRow className={cn("border-hairline hover:bg-slate-50/70", open && "bg-slate-50/70")}>
                    <TableCell className="text-ink px-3 py-2.5 font-bold">{run.id}</TableCell>
                    <TableCell className="text-ink px-3">{formatLongDateTime(run.uploadedAt)}</TableCell>
                    <TableCell className="text-ink-soft w-46.25 min-w-46.25 px-3 whitespace-normal">
                      {run.doorlockReport.name}
                    </TableCell>
                    <TableCell className="text-ink-soft w-46.25 min-w-46.25 px-3 whitespace-normal">
                      {run.reservationReport.name}
                    </TableCell>
                    <TableCell className="text-ink px-3 tabular-nums">{r ? r.records.toLocaleString() : run.imported ? run.imported.doorEvents.toLocaleString() : "—"}</TableCell>
                    <TableCell className="text-ink px-3 tabular-nums">{r ? r.anomalies : "—"}</TableCell>
                    <TableCell
                      className={cn("px-3 tabular-nums", r?.high ? "text-risk-high font-semibold" : "text-ink")}
                    >
                      {r ? r.high : "—"}
                    </TableCell>
                    <TableCell className="px-3">
                      <AuditRunStatusBadge status={run.status} />
                    </TableCell>
                    <TableCell className="text-ink max-w-22.5 px-3 whitespace-normal">{run.uploadedBy}</TableCell>
                    <TableCell className="px-3 pr-4">
                      <Button
                        variant="outline"
                        onClick={() => setOpenId(open ? null : run.id)}
                        aria-expanded={open}
                        aria-controls={`audit-${run.id}`}
                        className="border-input text-teal hover:text-teal h-8.5 rounded-lg px-3 text-[13px] font-semibold shadow-none"
                      >
                        {open ? "Hide report" : "View report"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow id={`audit-${run.id}`} className="border-hairline bg-surface-muted hover:bg-surface-muted">
                      <TableCell colSpan={COLUMN_COUNT} className="px-4 py-4 whitespace-normal">
                        <AuditRunSummary run={run} resultsHref={resultLinks[run.id]} />
                        <AuditActions run={run} canAnalyse={canAnalyse} isAdmin={isAdmin} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </table>
      </div>
    </Panel>
  );
}

function AuditActions({ run, canAnalyse, isAdmin }: { run: AuditRun; canAnalyse: boolean; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"analyse" | "delete" | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const completed = run.status === "Completed";
  const showAnalyse = completed ? isAdmin : canAnalyse;
  if (!showAnalyse && !isAdmin) return null;

  function analyse() {
    if (
      completed &&
      !window.confirm(
        `Re-analyse ${run.id} with the current Settings?\n\nIts findings are replaced: review status, assignments and investigation notes on the current findings will be lost.`
      )
    )
      return;
    setMessage(null);
    setBusy("analyse");
    start(async () => {
      const res = await analyseAuditNow(run.id);
      setBusy(null);
      if (res.ok) {
        setMessage({ tone: "ok", text: `Analysis finished: ${res.data.anomalies} finding${res.data.anomalies === 1 ? "" : "s"}. AI wording is being written in the background.` });
        router.refresh();
      } else setMessage({ tone: "error", text: res.error });
    });
  }

  function remove() {
    if (
      !window.confirm(
        `Delete ${run.id} permanently?\n\nIts door events, reservations, findings and investigation notes are removed. This can’t be undone.`
      )
    )
      return;
    setMessage(null);
    setBusy("delete");
    start(async () => {
      const res = await deleteAudit(run.id);
      setBusy(null);
      if (res.ok) router.refresh();
      else setMessage({ tone: "error", text: res.error });
    });
  }

  return (
    <div className="border-hairline mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
      {showAnalyse && (
        <Button
          variant="outline"
          onClick={analyse}
          disabled={pending}
          className="border-input text-ink h-8.5 gap-1.5 rounded-lg px-3 text-[13px] font-semibold shadow-none"
        >
          {busy === "analyse" ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
          {completed ? "Re-analyse with current Settings" : "Analyse now"}
        </Button>
      )}
      {isAdmin && (
        <Button
          variant="outline"
          onClick={remove}
          disabled={pending}
          className="border-input text-risk-high hover:text-risk-high h-8.5 gap-1.5 rounded-lg px-3 text-[13px] font-semibold shadow-none"
        >
          {busy === "delete" ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
          Delete audit
        </Button>
      )}
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={cn("text-[13px]", message.tone === "error" ? "text-risk-high" : "text-ok")}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function AuditRunStatusBadge({ status }: { status: AuditRunStatus }) {
  return (
    <Badge
      className={cn(
        "h-6 px-2.5 text-[12.5px] font-semibold",
        status === "Completed"
          ? "bg-ok-soft text-ok"
          : status === "Failed"
            ? "bg-risk-high-soft text-risk-high"
            : "bg-info-soft text-info"
      )}
    >
      {status}
    </Badge>
  );
}

function AuditRunSummary({ run, resultsHref }: { run: AuditRun; resultsHref?: string }) {
  if (run.status === "Failed") {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <p className="text-ink-soft max-w-180 text-[13.5px] leading-normal">
          <span className="text-risk-high font-semibold">Analysis did not run.</span> {run.error}
        </p>
        <Button asChild className="bg-teal hover:bg-teal-hover h-8.5 rounded-lg px-3 text-[13px] font-semibold">
          <Link href="/upload">Upload again</Link>
        </Button>
      </div>
    );
  }

  if (!run.result) {
    const i = run.imported;
    return (
      <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          <Fact label="Doorlock file">{run.doorlockReport.sizeLabel}</Fact>
          <Fact label="Reservation file">{run.reservationReport.sizeLabel}</Fact>
          <Fact label="Imported">
            {i ? `${i.doorEvents.toLocaleString()} door events · ${i.reservations.toLocaleString()} reservations` : "—"}
          </Fact>
          <Fact label="Overlapping period">{i?.period ?? "—"}</Fact>
        </dl>
        <p className="text-ink-soft max-w-105 text-[13px]">
          Files are imported and validated. Findings appear once the analysis runs.
        </p>
      </div>
    );
  }

  const r = run.result;
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
        <Fact label="Doorlock file">{run.doorlockReport.sizeLabel}</Fact>
        <Fact label="Reservation file">{run.reservationReport.sizeLabel}</Fact>
        <Fact label="Reservations matched">{r.reservationsMatched}</Fact>
        <Fact label="Processing time">{r.durationSeconds} s</Fact>
        <Fact label="Findings by risk">
          <span className="flex items-center gap-3">
            {(["high", "medium", "low"] as const).map((k) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ background: riskColor[k] }} />
                {r[k]} {k}
              </span>
            ))}
          </span>
        </Fact>
      </dl>
      {resultsHref && (
        <Button asChild className="bg-teal hover:bg-teal-hover h-8.5 rounded-lg px-3 text-[13px] font-semibold">
          <Link href={resultsHref}>Open full results</Link>
        </Button>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-subtle text-[11px] font-medium tracking-wider uppercase">{label}</dt>
      <dd className="text-ink mt-0.5 text-[13.5px] font-semibold">{children}</dd>
    </div>
  );
}
