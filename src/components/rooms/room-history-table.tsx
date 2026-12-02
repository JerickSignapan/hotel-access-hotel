import Link from "next/link";

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AuditBadge, CardTypeBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatShortDateTime } from "@/lib/format";
import type { AccessLogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[38px] px-3 text-[12.5px] font-semibold";

export function RoomHistoryTable({ events }: { events: AccessLogEntry[] }) {
  return (
    <Panel className="overflow-hidden">
      <h2 className="text-ink px-5 pt-5 pb-4 text-[16px] font-bold">Door access history</h2>
      <div className="border-hairline scrollbar-thin max-h-[560px] overflow-auto border-t">
        <table className="w-full min-w-[640px] text-[13.5px]">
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
                  No door events for this room in the sample.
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
                  <TableCell className="text-ink h-[41px] px-3">{formatShortDateTime(e.openTime)}</TableCell>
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
