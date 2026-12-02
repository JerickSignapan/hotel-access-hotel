"use client";

import Link from "next/link";
import { Fragment, useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { riskColor } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatLongDateTime } from "@/lib/format";
import type { AuditRun, AuditRunStatus } from "@/lib/mock-data/audits";
import { cn } from "@/lib/utils";

const th =
  "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[56px] px-3 text-[12.5px] leading-tight font-semibold whitespace-normal";

const COLUMN_COUNT = 10;

export function AuditHistoryTable({
  runs,
  resultLinks,
}: {
  runs: AuditRun[];
  resultLinks: Record<string, string>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <Panel className="overflow-hidden">
      <div className="scrollbar-thin max-h-[446px] overflow-auto">
        <table className="w-full min-w-[1100px] text-[13.5px]">
          <TableHeader className="[&_tr]:border-hairline">
            <TableRow className="hover:bg-transparent">
              <TableHead className={th}>Audit ID</TableHead>
              <TableHead className={th}>Upload date</TableHead>
              <TableHead className={th}>Doorlock report</TableHead>
              <TableHead className={th}>Reservation report</TableHead>
              <TableHead className={th}>Records</TableHead>
              <TableHead className={th}>Anomalies</TableHead>
              <TableHead className={cn(th, "w-[52px]")}>High-risk</TableHead>
              <TableHead className={th}>Status</TableHead>
              <TableHead className={cn(th, "w-[90px]")}>Uploaded by</TableHead>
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
                    <TableCell className="text-ink-soft w-[185px] min-w-[185px] px-3 whitespace-normal">
                      {run.doorlockReport.name}
                    </TableCell>
                    <TableCell className="text-ink-soft w-[185px] min-w-[185px] px-3 whitespace-normal">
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
                    <TableCell className="text-ink max-w-[90px] px-3 whitespace-normal">{run.uploadedBy}</TableCell>
                    <TableCell className="px-3 pr-4">
                      <Button
                        variant="outline"
                        onClick={() => setOpenId(open ? null : run.id)}
                        aria-expanded={open}
                        aria-controls={`audit-${run.id}`}
                        className="border-input text-teal hover:text-teal h-[34px] rounded-lg px-3 text-[13px] font-semibold shadow-none"
                      >
                        {open ? "Hide report" : "View report"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open && (
                    <TableRow id={`audit-${run.id}`} className="border-hairline bg-surface-muted hover:bg-surface-muted">
                      <TableCell colSpan={COLUMN_COUNT} className="px-4 py-4 whitespace-normal">
                        <AuditRunSummary run={run} resultsHref={resultLinks[run.id]} />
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
        <p className="text-ink-soft max-w-[720px] text-[13.5px] leading-[1.5]">
          <span className="text-risk-high font-semibold">Analysis did not run.</span> {run.error}
        </p>
        <Button asChild className="bg-teal hover:bg-teal-hover h-[34px] rounded-lg px-3 text-[13px] font-semibold">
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
        <p className="text-ink-soft max-w-[420px] text-[13px]">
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
        <Button asChild className="bg-teal hover:bg-teal-hover h-[34px] rounded-lg px-3 text-[13px] font-semibold">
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
