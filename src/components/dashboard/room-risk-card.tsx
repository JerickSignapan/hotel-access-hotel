import Link from "next/link";

import { riskColor } from "@/components/shared/badges";
import { Panel, PanelHeader } from "@/components/shared/panel";
import type { RoomRisk } from "@/lib/mock-data/dashboard";
import type { RiskLevel } from "@/lib/types";

const legend: { risk: RiskLevel; label: string }[] = [
  { risk: "high", label: "High" },
  { risk: "medium", label: "Medium" },
  { risk: "low", label: "Low" },
];

export function RoomRiskCard({ rooms }: { rooms: RoomRisk[] }) {
  const max = Math.max(...rooms.map((r) => r.flaggedEvents), 1);

  return (
    <Panel className="p-[18px]">
      <PanelHeader title="Room risk overview" subtitle="Rooms ranked by flagged door events" />
      <ul className="mt-3 space-y-[8px]">
        {rooms.map((r) => (
          <li key={r.room}>
            <Link
              href={`/rooms/${r.room}`}
              className="group flex items-center gap-4 text-[13.5px]"
              title={`Room ${r.room}: ${r.flaggedEvents} flagged events`}
            >
              <span className="text-ink w-[72px] shrink-0 font-medium whitespace-nowrap group-hover:underline">
                Room {r.room}
              </span>
              <span className="h-[14px] flex-1 overflow-hidden rounded-[3px] bg-[#eef1f5]">
                <span
                  className="block h-full rounded-[3px]"
                  style={{
                    width: `${(r.flaggedEvents / max) * 100}%`,
                    background: riskColor[r.risk],
                  }}
                />
              </span>
              <span className="text-ink w-7 shrink-0 text-right font-semibold tabular-nums">
                {r.flaggedEvents}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="text-ink-soft mt-4 flex items-center gap-4 text-[12.5px]">
        {legend.map((l) => (
          <span key={l.risk} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[2px]" style={{ background: riskColor[l.risk] }} />
            {l.label}
          </span>
        ))}
      </div>
    </Panel>
  );
}
