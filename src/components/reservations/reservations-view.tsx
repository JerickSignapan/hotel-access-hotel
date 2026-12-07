"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { FilterField, FilterSelect } from "@/components/shared/filter-field";
import { Panel } from "@/components/shared/panel";
import {
  filterReservations,
  reservationStatuses,
  type ReservationDetail,
} from "@/lib/reservation-query";
import type { Reservation, ReservationStatus } from "@/lib/types";
import { getReservationDetail } from "@/server/reservation-actions";
import { ReservationDetailPanel } from "./reservation-detail";
import { ReservationTable } from "./reservation-table";

export function ReservationsView({
  reservations,
  initialDetail,
}: {
  reservations: Reservation[];
  /** Detail of the first reservation; others load when selected. */
  initialDetail: { id: string; detail: ReservationDetail } | null;
}) {
  const [details, setDetails] = useState<Record<string, ReservationDetail>>(
    initialDetail ? { [initialDetail.id]: initialDetail.detail } : {}
  );
  const [detailError, setDetailError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | ReservationStatus>("all");
  const [selectedId, setSelectedId] = useState<string | null>(reservations[0]?.id ?? null);
  const detailRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(
    () => filterReservations(reservations, search, status),
    [reservations, search, status]
  );
  const selected = reservations.find((r) => r.id === selectedId);

  useEffect(() => {
    if (!selectedId || details[selectedId]) return;
    let cancelled = false;
    setDetailError(null);
    getReservationDetail(selectedId).then((res) => {
      if (cancelled) return;
      if (res.ok) setDetails((d) => ({ ...d, [selectedId]: res.data }));
      else setDetailError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedId, details]);

  function select(id: string) {
    setSelectedId(id);
    // Detail stacks below the table on narrower screens — bring it into view.
    if (window.matchMedia("(max-width: 1279px)").matches) {
      requestAnimationFrame(() =>
        detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
      );
    }
  }

  return (
    <div className="space-y-4.5">
      <Panel className="px-4 pt-4.5 pb-3.5">
        <div className="flex flex-wrap items-end gap-3">
          <FilterField id="rs-search" label="Search reservations" className="min-w-55 flex-1">
            <input
              id="rs-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Reservation no., guest or room"
              className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-9.5 w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]"
            />
          </FilterField>
          <FilterSelect
            id="rs-status"
            label="Status"
            className="w-30.5"
            value={status}
            onValueChange={(v) => setStatus(v as "all" | ReservationStatus)}
            options={[
              { value: "all", label: "All" },
              ...reservationStatuses.map((s) => ({ value: s, label: s })),
            ]}
          />
        </div>
      </Panel>

      <div className="grid items-start gap-4.5 xl:grid-cols-[minmax(0,1fr)_356px]">
        <ReservationTable rows={rows} selectedId={selectedId} onSelect={select} />
        <div ref={detailRef} className="scroll-mt-24 xl:sticky xl:top-25">
          {selected && details[selected.id] ? (
            <ReservationDetailPanel reservation={selected} detail={details[selected.id]} />
          ) : selected ? (
            <Panel className="text-subtle p-5 text-[13.5px]" aria-busy={!detailError}>
              {detailError ?? "Loading door access…"}
            </Panel>
          ) : (
            <Panel className="text-subtle p-5 text-[13.5px]">
              Select a reservation to see its door access.
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
