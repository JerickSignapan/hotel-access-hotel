import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/panel";
import type { RoomSummary } from "@/lib/rooms";
import { cn } from "@/lib/utils";

export function RoomAlertPill({ hasAlert, className }: { hasAlert: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center rounded-full px-3.5 text-[13.5px] font-semibold whitespace-nowrap",
        hasAlert ? "bg-risk-high-soft text-risk-high" : "bg-ok-soft text-ok",
        className
      )}
    >
      {hasAlert ? "Access Alert" : "No open alerts"}
    </span>
  );
}

export function RoomHeader({ summary }: { summary: RoomSummary }) {
  const occupancy = summary.currentGuest
    ? `Current guest: ${summary.currentGuest}`
    : "No current guest";

  return (
    <Panel className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4.5">
      <span className="bg-nav flex size-14 shrink-0 items-center justify-center rounded-xl text-[20px] font-bold text-white">
        {summary.room}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-ink text-[20px] leading-tight font-bold">Room {summary.room}</h2>
        <p className="text-ink-soft mt-1 text-[13.5px]">
          {[
            summary.community,
            summary.building.toLowerCase() !== summary.community.toLowerCase() && summary.building,
            `Floor ${summary.floor}`,
            occupancy,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex items-center gap-4">
        <RoomAlertPill hasAlert={summary.hasAlert} />
        <Button
          asChild
          variant="outline"
          className="border-input text-ink h-9.5 rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none"
        >
          <Link href="/rooms">All rooms</Link>
        </Button>
      </div>
    </Panel>
  );
}
