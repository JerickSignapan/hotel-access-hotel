"use client";

import Link from "next/link";
import { MoreHorizontal } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CardTypeBadge, RiskBadge, StatusBadge } from "@/components/shared/badges";
import type { Anomaly, ReviewStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const th =
  "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[42px] px-3 text-[12.5px] font-semibold";

const columns = [
  "Risk",
  "Anomaly ID",
  "Room",
  "Guest",
  "Category",
  "Card",
  "Holder",
  "Access date/time",
  "Evidence",
  "Review status",
  "Action",
];

export function AnomalyTable({
  rows,
  selected,
  onToggle,
  onSetStatus,
  canReview,
}: {
  rows: Anomaly[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onSetStatus: (id: string, status: ReviewStatus) => void;
  canReview: boolean;
}) {
  return (
    <div className="scrollbar-thin max-h-[650px] overflow-auto">
      <table className="w-full text-[13.5px]">
        <TableHeader className="[&_tr]:border-hairline">
          <TableRow className="hover:bg-transparent">
            {canReview && (
              <TableHead className={cn(th, "w-12 pl-4")}>
                <span className="sr-only">Select</span>
              </TableHead>
            )}
            {columns.map((c) => (
              <TableHead
                key={c}
                className={cn(th, c === "Evidence" && "text-center", c === "Action" && "pr-4")}
              >
                {c}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={columns.length + (canReview ? 1 : 0)} className="text-subtle py-12 text-center">
                No anomalies match these filters.
              </TableCell>
            </TableRow>
          ) : (
            rows.map((a) => {
              const isSelected = selected.has(a.id);
              return (
                <TableRow
                  key={a.id}
                  data-state={isSelected ? "selected" : undefined}
                  className="border-hairline data-[state=selected]:bg-teal-soft/50 hover:bg-slate-50/70"
                >
                  {canReview && (
                    <TableCell className="py-3.5 pl-4">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => onToggle(a.id)}
                        aria-label={`Select ${a.id}`}
                        className="border-input size-4 bg-white"
                      />
                    </TableCell>
                  )}
                  <TableCell className={cn("px-3", !canReview && "py-3.5 pl-4")}>
                    <RiskBadge risk={a.risk} />
                  </TableCell>
                  <TableCell className="text-ink px-3 font-semibold">{a.id}</TableCell>
                  <TableCell className="px-3">
                    <Link
                      href={`/rooms/${a.room}`}
                      className="text-ink font-semibold hover:underline"
                    >
                      {a.room}
                    </Link>
                  </TableCell>
                  <TableCell className="text-ink max-w-[80px] px-3 whitespace-normal">
                    {a.guest ?? "—"}
                  </TableCell>
                  <TableCell className="text-ink max-w-[96px] px-3 whitespace-normal">
                    {a.category}
                  </TableCell>
                  <TableCell className="px-3">
                    <CardTypeBadge type={a.cardType} />
                  </TableCell>
                  <TableCell className="text-ink max-w-[130px] px-3 whitespace-normal">
                    {a.holder}
                  </TableCell>
                  <TableCell className="text-ink px-3">{a.accessAt}</TableCell>
                  <TableCell className="text-ink px-3 text-center tabular-nums">
                    {a.evidenceCount}
                  </TableCell>
                  <TableCell className="px-3">
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="px-3 pr-4">
                    <div className="flex items-center gap-1.5">
                      <Button
                        asChild
                        variant="outline"
                        className="border-input text-teal hover:text-teal h-[34px] rounded-lg px-2.5 text-[13px] font-semibold shadow-none"
                      >
                        <Link href={`/anomalies/${a.id}`}>Details</Link>
                      </Button>
                      <RowMenu anomaly={a} onSetStatus={onSetStatus} canReview={canReview} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </table>
    </div>
  );
}

function RowMenu({
  anomaly,
  onSetStatus,
  canReview,
}: {
  anomaly: Anomaly;
  onSetStatus: (id: string, status: ReviewStatus) => void;
  canReview: boolean;
}) {
  const set = (s: ReviewStatus) => () => onSetStatus(anomaly.id, s);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          aria-label={`More actions for ${anomaly.id}`}
          className="border-input text-ink size-[34px] rounded-lg p-0 shadow-none"
        >
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {canReview && (
          <>
            <DropdownMenuItem onSelect={set("under-review")}>Mark under review</DropdownMenuItem>
            <DropdownMenuItem onSelect={set("reviewed")}>Mark reviewed</DropdownMenuItem>
            <DropdownMenuItem onSelect={set("resolved")}>Mark resolved</DropdownMenuItem>
            <DropdownMenuItem onSelect={set("false-positive")}>Mark as false positive</DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem asChild>
          <Link href={`/rooms/${anomaly.room}`}>Open Room {anomaly.room}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
