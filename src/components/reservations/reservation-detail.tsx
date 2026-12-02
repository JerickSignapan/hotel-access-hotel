import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { ReservationStatusBadge, riskColor } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { formatLongDate, formatShortDateTime } from "@/lib/format";
import type { ReservationDetail } from "@/lib/reservation-query";
import type { AccessLogEntry, Reservation } from "@/lib/types";
import { cn } from "@/lib/utils";

function eventDot(e: AccessLogEntry) {
  if (e.audit === "flagged") return "bg-risk-high";
  if (e.audit === "staff-normal") return "bg-subtle";
  return "bg-[#22c55e]";
}

export function ReservationDetailPanel({
  reservation,
  detail,
}: {
  reservation: Reservation;
  detail: ReservationDetail;
}) {
  const r = reservation;
  return (
    <Panel className="p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-ink text-[17px] font-bold">{r.id}</h2>
        <ReservationStatusBadge status={r.status} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
        <Field label="Guest">{r.guest}</Field>
        <Field label="Guests / rooms">
          {r.guests} / {r.rooms.length}
        </Field>
        <Field label="Check-in">{formatLongDate(r.checkIn)}</Field>
        <Field label="Check-out">{formatLongDate(r.checkOut)}</Field>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        {r.rooms.map((room) => (
          <Button
            key={room}
            asChild
            variant="outline"
            className="border-input text-ink h-8 rounded-lg px-3 text-[13px] font-semibold shadow-none"
          >
            <Link href={`/rooms/${room}`}>Room {room}</Link>
          </Button>
        ))}
      </div>

      <h3 className="text-ink mt-5 text-[15px] font-bold">Matching door access</h3>
      {detail.events.length ? (
        <ul className="divide-hairline scrollbar-thin mt-1.5 max-h-[300px] divide-y overflow-y-auto pr-1">
          {detail.events.map((e) => (
            <li key={e.id} className="flex items-center gap-2.5 py-2.5 text-[12.5px]">
              <span className={cn("size-2 shrink-0 rounded-full", eventDot(e))} aria-hidden />
              <span className="text-ink-soft flex-1">
                {formatShortDateTime(e.openTime)} · Rm {e.room}
              </span>
              <span className="text-ink-soft truncate text-right">{e.holder}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-subtle mt-2 text-[13px]">No door events in this period.</p>
      )}

      <h3 className="text-ink mt-5 text-[15px] font-bold">Related anomalies</h3>
      {detail.anomalies.length ? (
        <ul className="mt-2 space-y-2">
          {detail.anomalies.map((a) => (
            <li key={a.id}>
              <Link
                href={`/anomalies/${a.id}`}
                className="border-hairline flex items-center gap-2.5 rounded-lg border px-3 py-2 hover:bg-slate-50"
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: riskColor[a.risk] }} />
                <span className="text-ink flex-1 text-[13.5px]">{a.category}</span>
                <span className="text-subtle text-[12.5px]">{a.id}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-subtle mt-2 text-[13px]">None for this reservation.</p>
      )}
    </Panel>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-subtle text-[11px] font-medium tracking-wider uppercase">{label}</dt>
      <dd className="text-ink mt-0.5 text-[14.5px] font-semibold">{children}</dd>
    </div>
  );
}
