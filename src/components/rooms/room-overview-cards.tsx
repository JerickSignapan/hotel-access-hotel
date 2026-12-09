import Link from "next/link";
import type { ReactNode } from "react";

import { CardTypeBadge, riskColor } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { reviewStatusLabels } from "@/lib/anomaly-query";
import { formatLongDate } from "@/lib/format";
import { reservationStatusText, type RoomSummary } from "@/lib/rooms";
import { cn } from "@/lib/utils";

function CardTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h2 className={cn("text-ink text-[16px] font-bold", className)}>{children}</h2>;
}

export function RoomReservationsCard({ summary }: { summary: RoomSummary }) {
  return (
    <Panel className="p-4.5">
      <CardTitle>Reservations</CardTitle>
      {summary.reservations.length ? (
        <ul className="mt-3 space-y-2">
          {summary.reservations.map((r) => (
            <li key={r.id} className="border-hairline rounded-lg border px-3 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-ink text-[13.5px] font-semibold">{r.guest}</span>
                <span className={cn("text-[12.5px] font-semibold", reservationStatusText[r.status])}>
                  {r.status}
                </span>
              </div>
              <p className="text-ink-soft mt-0.5 text-[12.5px]">
                {r.number ? `Res. ${r.number}` : "No reservation no."} · {formatLongDate(r.checkIn)} → {formatLongDate(r.checkOut)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-subtle mt-3 text-[13.5px]">No reservations for this room in the report.</p>
      )}
    </Panel>
  );
}

export function AccessFrequencyCard({ summary }: { summary: RoomSummary }) {
  const max = Math.max(1, ...summary.perDay.map((d) => d.count));
  return (
    <Panel className="p-4.5">
      <CardTitle>Access frequency</CardTitle>
      <div className="mt-4 flex h-27.5 items-end gap-4.5 border-b border-[#cfd6e0] px-2">
        {summary.perDay.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="text-ink mb-1 text-[12.5px] font-semibold">{d.count}</span>
            <div
              className="bg-teal w-full rounded-t-[3px]"
              style={{ height: `${(d.count / max) * 82}%`, minHeight: d.count ? 4 : 0 }}
              title={`${d.label}: ${d.count} openings`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-4.5 px-2">
        {summary.perDay.map((d) => (
          <span key={d.label} className="text-subtle flex-1 text-center text-[11.5px]">
            {d.label}
          </span>
        ))}
      </div>
    </Panel>
  );
}

export function HoldersCard({ summary }: { summary: RoomSummary }) {
  return (
    <Panel className="p-4.5">
      <CardTitle>Card types &amp; holders</CardTitle>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {summary.cardTypes.map((t) => (
          <CardTypeBadge key={t} type={t} />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {summary.holders.map((h) => (
          <span key={h} className="bg-secondary text-ink-soft rounded-md px-2 py-1 text-[12.5px]">
            {h}
          </span>
        ))}
      </div>

      <CardTitle className="mt-4">Anomaly history</CardTitle>
      {summary.anomalies.length ? (
        <ul className="mt-2.5 space-y-2">
          {summary.anomalies.map((a) => (
            <li key={a.id}>
              <Link
                href={`/anomalies/${a.id}`}
                className="border-hairline flex items-center gap-2.5 rounded-lg border px-3 py-2 hover:bg-slate-50"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: riskColor[a.risk] }} />
                <span className="text-ink flex-1 text-[13.5px]">{a.category}</span>
                <span className="text-subtle text-[12.5px]">{reviewStatusLabels[a.status]}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-subtle mt-2.5 text-[13.5px]">No anomalies for this room.</p>
      )}
    </Panel>
  );
}
