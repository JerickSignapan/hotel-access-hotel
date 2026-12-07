import Link from "next/link";

import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { Panel } from "@/components/shared/panel";
import { ReservationStatusBadge, RiskBadge } from "@/components/shared/badges";
import { reviewStatusLabels } from "@/lib/anomaly-query";
import { formatLongDate } from "@/lib/format";
import { getCurrentAudit, listAnomalies, listReservations } from "@/server/repo";
import { getAllRoomSummaries } from "@/server/rooms";

const LIMIT = 20;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const header = <AppHeader title="Search" breadcrumbs={[{ label: "Search" }]} />;
  const current = await getCurrentAudit();
  if (!current) {
    return (
      <>
        {header}
        <PageBody>
          <NoAuditYet />
        </PageBody>
      </>
    );
  }

  const needle = q.toLowerCase();
  const has = (...values: (string | null | undefined)[]) => values.some((v) => v?.toLowerCase().includes(needle));
  const [anomalies, reservations, rooms] = q
    ? await Promise.all([listAnomalies(current.run.id), listReservations(current.run.id), getAllRoomSummaries()])
    : [[], [], []];

  const roomHits = (rooms ?? []).filter((r) => r.room === q || r.room.startsWith(q) || has(r.currentGuest));
  const anomalyHits = anomalies.filter((a) => has(a.id, a.room, a.guest, a.holder, a.category));
  const reservationHits = reservations.filter((r) => has(r.number, r.guest, ...r.rooms));
  const total = roomHits.length + anomalyHits.length + reservationHits.length;

  return (
    <>
      {header}
      <PageBody>
        <div className="space-y-4.5">
          <p className="text-ink-soft text-[14px]">
            {q ? (
              <>
                {total ? `${total} result${total === 1 ? "" : "s"}` : "No results"} for <strong className="text-ink">“{q}”</strong> in
                audit {current.run.id} · {current.metrics.period}.
              </>
            ) : (
              "Type a room number, guest name, reservation number or anomaly ID in the search box above."
            )}
          </p>

          {roomHits.length > 0 && (
            <Section title="Rooms" count={roomHits.length}>
              {roomHits.slice(0, LIMIT).map((r) => (
                <Row key={r.room} href={`/rooms/${r.room}`} title={`Room ${r.room}`}>
                  Floor {r.floor} · {r.eventCount.toLocaleString()} door events · {r.anomalyCount} findings
                  {r.currentGuest ? ` · Current guest: ${r.currentGuest}` : ""}
                </Row>
              ))}
            </Section>
          )}

          {anomalyHits.length > 0 && (
            <Section title="Findings" count={anomalyHits.length}>
              {anomalyHits.slice(0, LIMIT).map((a) => (
                <Row key={a.id} href={`/anomalies/${a.id}`} title={`${a.id} · Room ${a.room} · ${a.category}`} badge={<RiskBadge risk={a.risk} />}>
                  {a.accessAt} · {a.guest ?? a.holder} · {reviewStatusLabels[a.status]}
                </Row>
              ))}
            </Section>
          )}

          {reservationHits.length > 0 && (
            <Section title="Reservations" count={reservationHits.length}>
              {reservationHits.slice(0, LIMIT).map((r) => (
                <Row
                  key={r.id}
                  href={`/rooms/${r.rooms[0]}`}
                  title={`${r.guest}${r.number ? ` · ${r.number}` : ""}`}
                  badge={<ReservationStatusBadge status={r.status} />}
                >
                  Room{r.rooms.length > 1 ? "s" : ""} {r.rooms.join(", ")} · {formatLongDate(r.checkIn)} → {formatLongDate(r.checkOut)}
                </Row>
              ))}
            </Section>
          )}
        </div>
      </PageBody>
    </>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <Panel className="overflow-hidden">
      <h2 className="text-ink border-hairline border-b px-5 py-3.5 text-[15px] font-bold">
        {title} <span className="text-subtle font-normal">({count}{count > LIMIT ? `, first ${LIMIT} shown` : ""})</span>
      </h2>
      <ul>{children}</ul>
    </Panel>
  );
}

function Row({ href, title, badge, children }: { href: string; title: string; badge?: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="border-hairline border-b last:border-b-0">
      <Link href={href} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
        {badge}
        <span className="min-w-0">
          <span className="text-ink block text-[14px] font-semibold">{title}</span>
          <span className="text-ink-soft block text-[13px]">{children}</span>
        </span>
      </Link>
    </li>
  );
}
