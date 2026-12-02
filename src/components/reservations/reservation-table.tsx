"use client";

import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReservationStatusBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatLongDate } from "@/lib/format";
import type { Reservation } from "@/lib/types";
import { cn } from "@/lib/utils";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[38px] px-3 text-[12.5px] font-semibold";

export function ReservationTable({
  rows,
  selectedId,
  onSelect,
}: {
  rows: Reservation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Panel className="min-w-0 overflow-hidden">
      <div className="scrollbar-thin max-h-[680px] overflow-auto">
        <table className="w-full min-w-[700px] text-[13.5px]">
          <TableHeader className="[&_tr]:border-hairline">
            <TableRow className="hover:bg-transparent">
              <TableHead className={th}>Reservation no.</TableHead>
              <TableHead className={th}>Guest</TableHead>
              <TableHead className={th}>Rooms</TableHead>
              <TableHead className={th}>Status</TableHead>
              <TableHead className={th}>Check-in</TableHead>
              <TableHead className={th}>Check-out</TableHead>
              <TableHead className={cn(th, "pr-4 text-center")}>Guests</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={7} className="text-subtle py-12 text-center">
                  No reservations match these filters.
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => {
                const selected = r.id === selectedId;
                return (
                  <TableRow
                    key={r.id}
                    onClick={() => onSelect(r.id)}
                    data-state={selected ? "selected" : undefined}
                    className="border-hairline cursor-pointer hover:bg-slate-50/80 data-[state=selected]:bg-[#eef6f4]"
                  >
                    <TableCell className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(r.id);
                        }}
                        aria-pressed={selected}
                        className="text-teal font-semibold hover:underline"
                      >
                        {r.id}
                      </button>
                    </TableCell>
                    <TableCell className="text-ink max-w-[130px] px-3 whitespace-normal">
                      {r.guest}
                    </TableCell>
                    <TableCell className="text-ink max-w-[80px] px-3 font-semibold whitespace-normal">
                      {r.rooms.join(", ")}
                    </TableCell>
                    <TableCell className="px-3">
                      <ReservationStatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-ink px-3">{formatLongDate(r.checkIn)}</TableCell>
                    <TableCell className="text-ink px-3">{formatLongDate(r.checkOut)}</TableCell>
                    <TableCell className="text-ink px-3 pr-4 text-center tabular-nums">
                      {r.guests}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </table>
      </div>
    </Panel>
  );
}
