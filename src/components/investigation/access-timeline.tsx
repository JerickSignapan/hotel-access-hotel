import type { ReactNode } from "react";

import { Panel } from "@/components/shared/panel";
import { formatShortDateTime } from "@/lib/format";
import type { Investigation } from "@/lib/investigation";
import { addDays, dayLabel } from "@/lib/time";
import { cn } from "@/lib/utils";

const TEAL_DOT = "bg-teal";
const STAFF_SQUARE = "bg-[#475569]";

export function AccessTimeline({ investigation }: { investigation: Investigation }) {
  const { range, stay, evidence } = investigation;
  const span = range.end - range.start;
  const pct = (m: number) => `${Math.min(100, Math.max(0, ((m - range.start) / span) * 100))}%`;

  const days: number[] = [];
  for (let d = range.start; d <= range.end; d = addDays(d, 1)) days.push(d);
  const title = `${dayLabel(range.start)} – ${dayLabel(addDays(range.end, -1))}, ${new Date(range.start * 60000).getUTCFullYear()}`;

  const normal = evidence.filter((e) => e.audit !== "flagged");
  const flagged = evidence.filter((e) => e.audit === "flagged");

  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ink text-[16px] font-bold">Timeline · {title}</h2>
        <ul className="text-ink-soft flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px]">
          <Legend swatch={<span className="h-2 w-5 rounded-full bg-[#bfe5df]" />}>Reservation stay</Legend>
          <Legend swatch={<span className={cn("size-2.5 rounded-full", TEAL_DOT)} />}>Guest access</Legend>
          <Legend swatch={<span className={cn("size-2.5 rounded-[2px]", STAFF_SQUARE)} />}>Staff access</Legend>
          <Legend swatch={<span className="bg-risk-high size-2.5 rounded-full" />}>Flagged access</Legend>
        </ul>
      </div>

      <div className="mt-5 grid grid-cols-[84px_1fr] items-center gap-x-3 gap-y-2.5 sm:grid-cols-[112px_1fr]">
        <LaneLabel>Reservation</LaneLabel>
        <Lane>
          {stay && (
            <>
              <div
                className="absolute top-1/2 h-4 -translate-y-1/2 bg-[#bfe5df]"
                style={{ left: pct(stay.start), right: `calc(100% - ${pct(stay.end)})` }}
                title="Reservation stay"
              />
              <div className="bg-teal absolute inset-y-1 w-0.5" style={{ left: pct(stay.start) }} title="Check-in" />
              <div className="bg-risk-high absolute inset-y-1 w-0.5" style={{ left: pct(stay.end) }} title="Checkout" />
            </>
          )}
        </Lane>

        <LaneLabel>Door events</LaneLabel>
        <Lane>
          {normal.map((e) => (
            <Marker
              key={e.id}
              left={pct(e.minutes)}
              className={e.holderKind === "staff" ? cn("size-[11px] rounded-[2px]", STAFF_SQUARE) : cn("size-3 rounded-full", TEAL_DOT)}
              label={`${formatShortDateTime(e.openTime)} · ${e.holder}`}
            />
          ))}
        </Lane>

        <LaneLabel className="text-risk-high">Flagged</LaneLabel>
        <Lane className="bg-[#fdf0f0]">
          {flagged.map((e) => (
            <Marker
              key={e.id}
              left={pct(e.minutes)}
              className="bg-risk-high size-3 rounded-full ring-2 ring-[#fdf0f0]"
              label={`${formatShortDateTime(e.openTime)} · ${e.holder} (flagged)`}
            />
          ))}
        </Lane>

        <div />
        <div className="text-subtle relative mt-1 h-4 text-[11.5px]">
          {days.map((d, i) => {
            const first = i === 0;
            const last = i === days.length - 1;
            return (
              <span
                key={d}
                className={cn(
                  "absolute whitespace-nowrap",
                  first ? "" : last ? "-translate-x-full" : "-translate-x-1/2",
                  !first && !last && days.length > 5 && "hidden sm:inline"
                )}
                style={{ left: pct(d) }}
              >
                {dayLabel(d)}
              </span>
            );
          })}
        </div>
      </div>

      <p className="text-ink-soft mt-4 text-[13.5px]">
        {investigation.normalCount} normal event(s) and {investigation.flaggedCount} flagged
        event(s).
        {investigation.flaggedAfterCheckout > 0 &&
          ` ${investigation.flaggedAfterCheckout} flagged event(s) occurred after checkout.`}
      </p>
    </Panel>
  );
}

function Legend({ swatch, children }: { swatch: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      {swatch}
      {children}
    </li>
  );
}

function LaneLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("text-ink-soft text-[12.5px] font-semibold", className)}>{children}</span>;
}

function Lane({ children, className }: { children?: ReactNode; className?: string }) {
  return <div className={cn("bg-surface-muted relative h-[34px] rounded-md", className)}>{children}</div>;
}

function Marker({ left, className, label }: { left: string; className: string; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("absolute top-1/2 -translate-x-1/2 -translate-y-1/2", className)}
      style={{ left }}
    />
  );
}
