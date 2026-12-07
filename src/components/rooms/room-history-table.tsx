import Link from "next/link";

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditBadge, CardTypeBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatShortDateTime } from "@/lib/format";
import type { AccessLogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-9.5 px-3 text-[12.5px] font-semibold";

/** Newest events shown here; the rest are in Access Logs (a busy room has ~1,500 a year). */
const SHOWN = 300;

export function RoomHistoryTable({ events: all, room }: { events: AccessLogEntry[]; room: string }) {
  // Flagged events always show, even when older than the newest SHOWN.
  const newest = all.slice(0, SHOWN);
  const olderFlagged = all.slice(SHOWN).filter((e) => e.audit === "flagged");
  const events = [...newest, ...olderFlagged];
  const hidden = all.length - events.length;
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 pt-5 pb-4">
        <h2 className="text-ink text-[16px] font-bold">Door access history</h2>
        {hidden > 0 && (
          <p className="text-subtle text-[12.5px]">
            Newest {SHOWN.toLocaleString()} and every flagged event of {all.length.toLocaleString()} ·{" "}
            <Link href={`/access-logs?q=${room}&sort=room`} className="text-teal font-semibold hover:underline">
              All {all.length.toLocaleString()} in Access Logs
            </Link>
          </p>
        )}
      </div>
      <div className="border-hairline scrollbar-thin max-h-140 overflow-auto border-t">
        <table className="w-full min-w-160 text-[13.5px]">
          <TableHeader className="[&_tr]:border-hairline">
            <TableRow className="hover:bg-transparent">
              <TableHead className={th}>Open time</TableHead>
              <TableHead className={th}>Holder</TableHead>
              <TableHead className={th}>Card type</TableHead>
              <TableHead className={th}>Open way</TableHead>
              <TableHead className={th}>Audit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={5} className="text-subtle py-10 text-center">
                  No door events for this room in the doorlock report.
                </TableCell>
              </TableRow>
            ) : (
              events.map((e) => (
                <TableRow
                  key={e.id}
                  className={cn(
                    "border-hairline",
                    e.audit === "flagged" ? "bg-[#fff7f7] hover:bg-[#fff0f0]" : "hover:bg-slate-50/70"
                  )}
                >
                  <TableCell className="text-ink h-10.25 px-3">{formatShortDateTime(e.openTime)}</TableCell>
                  <TableCell className="text-ink px-3">{e.holder}</TableCell>
                  <TableCell className="px-3">
                    <CardTypeBadge type={e.cardType} />
                  </TableCell>
                  <TableCell className="text-ink px-3">{e.openWay}</TableCell>
                  <TableCell className="px-3">
                    {e.anomalyId ? (
                      <Link href={`/anomalies/${e.anomalyId}`} title={`Evidence for ${e.anomalyId}`}>
                        <AuditBadge result={e.audit} />
                      </Link>
                    ) : (
                      <AuditBadge result={e.audit} />
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </table>
      </div>
    </Panel>
  );
}
