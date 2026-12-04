import type { ReactNode } from "react";

import { Panel } from "@/components/shared/panel";
import { formatLongDateTime } from "@/lib/format";
import type { Anomaly, Reservation } from "@/lib/types";

export function ReservationCard({
  anomaly,
  reservation,
  timeDifference,
  graceMinutes,
}: {
  anomaly: Anomaly;
  reservation: Reservation | undefined;
  timeDifference: string | null;
  graceMinutes: number;
}) {
  return (
    <Panel className="p-5">
      <h2 className="text-ink text-[16px] font-bold">Guest reservation</h2>

      {reservation ? (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3.5">
          <Field label="Guest">{reservation.guest}</Field>
          <Field label="Reservation no.">{reservation.id}</Field>
          <Field label="Room">{reservation.rooms.join(", ")}</Field>
          <Field label="Status">{reservation.status}</Field>
          <Field label="Check-in">{formatLongDateTime(reservation.checkIn)}</Field>
          <Field label="Checkout">{formatLongDateTime(reservation.checkOut)}</Field>
        </dl>
      ) : (
        <p className="text-ink-soft bg-surface-muted mt-4 rounded-lg px-4 py-3 text-[13.5px] leading-normal">
          No reservation was active for Room {anomaly.room} during the flagged period. The room is
          treated as vacant.
        </p>
      )}

      {timeDifference && (
        <p className="mt-4 rounded-lg bg-[#fff4e0] px-3 py-2.5 text-[13.5px] leading-[1.45] text-[#b45309]">
          <span className="font-bold text-[#92400e]">Time difference:</span> {timeDifference} after
          the recorded checkout (grace period: {graceMinutes} min).
        </p>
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
