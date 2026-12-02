"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FilterField, FilterSelect } from "@/components/shared/filter-field";
import { Panel } from "@/components/shared/panel";
import { reservationStatusText, type RoomSummary } from "@/lib/rooms";
import { cn } from "@/lib/utils";
import { RoomAlertPill } from "./room-header";

const th = "text-ink-soft bg-surface-muted sticky top-0 z-10 h-[38px] px-3 text-[12.5px] font-semibold";

/**
 * Room Monitoring index. Not in the design references — built from the
 * existing filter bar / table patterns so the sidebar link has a destination.
 */
export function RoomsListView({ rooms }: { rooms: RoomSummary[] }) {
  const [search, setSearch] = useState("");
  const [floor, setFloor] = useState("all");
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const floors = [...new Set(rooms.map((r) => r.floor))].sort();

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms
      .filter((r) => {
        if (q && !r.room.includes(q) && !(r.currentGuest ?? "").toLowerCase().includes(q)) return false;
        if (floor !== "all" && r.floor !== Number(floor)) return false;
        if (onlyAlerts && !r.hasAlert) return false;
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.hasAlert) - Number(a.hasAlert) ||
          b.flaggedCount - a.flaggedCount ||
          Number(a.room) - Number(b.room)
      );
  }, [rooms, search, floor, onlyAlerts]);

  const alertCount = rooms.filter((r) => r.hasAlert).length;

  return (
    <div className="space-y-[18px]">
      <Panel className="px-4 pt-[18px] pb-[14px]">
        <div className="flex flex-wrap items-end gap-3">
          <FilterField id="rm-search" label="Search" className="w-full sm:w-[280px]">
            <input
              id="rm-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Room number or guest"
              className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-[38px] w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]"
            />
          </FilterField>
          <FilterSelect
            id="rm-floor"
            label="Floor"
            className="w-[110px]"
            value={floor}
            onValueChange={setFloor}
            options={[
              { value: "all", label: "All floors" },
              ...floors.map((f) => ({ value: String(f), label: `Floor ${f}` })),
            ]}
          />
          <label
            htmlFor="rm-alerts"
            className="text-ink-soft flex h-[38px] cursor-pointer items-center gap-2 text-[13.5px]"
          >
            <Checkbox
              id="rm-alerts"
              checked={onlyAlerts}
              onCheckedChange={(v) => setOnlyAlerts(v === true)}
              className="border-input size-4 bg-white"
            />
            Only rooms with open alerts ({alertCount})
          </label>
        </div>
      </Panel>

      <Panel className="overflow-hidden">
        <div className="scrollbar-thin max-h-[680px] overflow-auto">
          <table className="w-full min-w-[900px] text-[13.5px]">
            <TableHeader className="[&_tr]:border-hairline">
              <TableRow className="hover:bg-transparent">
                {["Room", "Floor", "Current guest", "Latest reservation", "Door events", "Flagged", "Anomalies", "Status", "Action"].map((c) => (
                  <TableHead key={c} className={cn(th, c === "Action" && "pr-4")}>
                    {c}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="text-subtle py-12 text-center">
                    No rooms match these filters.
                  </TableCell>
                </TableRow>
              ) : (
                visible.map((r) => {
                  const latest = r.reservations[0];
                  return (
                    <TableRow key={r.room} className="border-hairline hover:bg-slate-50/70">
                      <TableCell className="h-12 px-3">
                        <Link href={`/rooms/${r.room}`} className="text-ink font-semibold hover:underline">
                          {r.room}
                        </Link>
                      </TableCell>
                      <TableCell className="text-ink px-3">{r.floor}</TableCell>
                      <TableCell className="text-ink px-3">{r.currentGuest ?? "—"}</TableCell>
                      <TableCell className="px-3">
                        {latest ? (
                          <span className="text-ink-soft">
                            {latest.id} ·{" "}
                            <span className={cn("font-semibold", reservationStatusText[latest.status])}>
                              {latest.status}
                            </span>
                          </span>
                        ) : (
                          <span className="text-subtle">—</span>
                        )}
                      </TableCell>
                      <TableCell className="text-ink px-3 tabular-nums">{r.events.length}</TableCell>
                      <TableCell className={cn("px-3 tabular-nums", r.flaggedCount ? "text-risk-high font-semibold" : "text-ink")}>
                        {r.flaggedCount}
                      </TableCell>
                      <TableCell className="text-ink px-3 tabular-nums">{r.anomalies.length}</TableCell>
                      <TableCell className="px-3">
                        <RoomAlertPill hasAlert={r.hasAlert} className="h-6 px-2.5 text-[12.5px]" />
                      </TableCell>
                      <TableCell className="px-3 pr-4">
                        <Button
                          asChild
                          variant="outline"
                          className="border-input text-teal hover:text-teal h-[34px] rounded-lg px-3 text-[13px] font-semibold shadow-none"
                        >
                          <Link href={`/rooms/${r.room}`}>View activity</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </table>
        </div>
        <p className="text-ink-soft border-hairline border-t px-4 py-4 text-[13px]">
          Showing {visible.length} of {rooms.length} rooms with activity in this sample
        </p>
      </Panel>
    </div>
  );
}
