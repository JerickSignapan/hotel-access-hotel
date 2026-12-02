"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditBadge, CardTypeBadge } from "@/components/shared/badges";
import type { SortKey, SortState } from "@/lib/access-log-query";
import { formatShortDateTime } from "@/lib/format";
import type { AccessLogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[38px] px-3 text-[12.5px] font-semibold first:pl-3";

export function AccessLogTable({
  rows,
  sort,
  onSort,
}: {
  rows: AccessLogEntry[];
  sort: SortState;
  onSort: (key: SortKey) => void;
}) {
  return (
    <div className="scrollbar-thin max-h-[560px] overflow-auto">
      <table className="w-full caption-bottom text-[13.5px]">
        <TableHeader className="[&_tr]:border-hairline">
          <TableRow className="hover:bg-transparent">
            <TableHead className={th}>Community</TableHead>
            <TableHead className={th}>Building</TableHead>
            <TableHead className={th}>Floor</TableHead>
            <SortableHead sortKey="room" sort={sort} onSort={onSort}>
              Room
            </SortableHead>
            <TableHead className={th}>Holder</TableHead>
            <TableHead className={th}>Issuer</TableHead>
            <TableHead className={th}>Card type</TableHead>
            <TableHead className={th}>Open way</TableHead>
            <TableHead className={th}>Record type</TableHead>
            <SortableHead sortKey="openTime" sort={sort} onSort={onSort}>
              Open time
            </SortableHead>
            <TableHead className={cn(th, "pr-4")}>Audit</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={11} className="text-subtle py-12 text-center">
                No door events match these filters.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((r) => (
              <TableRow
                key={r.id}
                className={cn(
                  "border-hairline",
                  r.audit === "flagged" ? "bg-[#fff7f7] hover:bg-[#fff0f0]" : "hover:bg-slate-50/70"
                )}
              >
                <TableCell className="text-ink-soft h-11 px-3">{r.community}</TableCell>
                <TableCell className="text-ink-soft px-3">{r.building}</TableCell>
                <TableCell className="text-ink px-3">{r.floor}</TableCell>
                <TableCell className="px-3">
                  <Link href={`/rooms/${r.room}`} className="text-ink font-semibold hover:underline">
                    {r.room}
                  </Link>
                </TableCell>
                <TableCell className="text-ink px-3">{r.holder}</TableCell>
                <TableCell className="text-ink-soft px-3">{r.issuer}</TableCell>
                <TableCell className="px-3">
                  <CardTypeBadge type={r.cardType} />
                </TableCell>
                <TableCell className="text-ink px-3">{r.openWay}</TableCell>
                <TableCell className="text-ink px-3">{r.recordType}</TableCell>
                <TableCell className="text-ink px-3">{formatShortDateTime(r.openTime)}</TableCell>
                <TableCell className="px-3 pr-4">
                  {r.anomalyId ? (
                    <Link href={`/anomalies/${r.anomalyId}`} title={`Evidence for ${r.anomalyId}`}>
                      <AuditBadge result={r.audit} withDot />
                    </Link>
                  ) : (
                    <AuditBadge result={r.audit} withDot />
                  )}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </table>
    </div>
  );
}

function SortableHead({
  sortKey,
  sort,
  onSort,
  children,
}: {
  sortKey: SortKey;
  sort: SortState;
  onSort: (key: SortKey) => void;
  children: ReactNode;
}) {
  const active = sort.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={th}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="hover:text-ink inline-flex items-center gap-1"
      >
        {children}
        <Icon className="size-3" strokeWidth={2.25} />
      </button>
    </TableHead>
  );
}
