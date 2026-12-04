"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Panel } from "@/components/shared/panel";
import { Pagination } from "@/components/shared/pagination";
import {
  anomaliesToCsv,
  defaultAnomalyFilters,
  filterAnomalies,
  type AnomalyFilters,
} from "@/lib/anomaly-query";
import { dateOptions, floorsOf } from "@/lib/date-filter";
import { downloadCsv } from "@/lib/download";
import type { Anomaly, Investigator, ReviewStatus } from "@/lib/types";
import { assignInvestigator, setAnomalyStatus, type ActionResult } from "@/server/actions";
import { AnomalyFiltersBar } from "./anomaly-filters";
import { AnomalyTable } from "./anomaly-table";

const PAGE_SIZE = 8;

const outlineBtn =
  "border-input text-ink h-9 rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none";

type Notice = { tone: "ok" | "error"; text: string } | null;

export function AnomalyReportsView({
  initialAnomalies,
  investigators,
  canReview,
}: {
  initialAnomalies: Anomaly[];
  investigators: Investigator[];
  canReview: boolean;
}) {
  const [items, setItems] = useState(initialAnomalies);
  const [filters, setFilters] = useState<AnomalyFilters>(defaultAnomalyFilters);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (notice?.tone !== "ok") return;
    const t = window.setTimeout(() => setNotice(null), 3500);
    return () => window.clearTimeout(t);
  }, [notice]);

  const filtered = useMemo(() => filterAnomalies(items, filters), [items, filters]);
  const dates = useMemo(
    () => dateOptions(initialAnomalies.map((a) => a.accessAtIso).filter((t): t is string => Boolean(t))),
    [initialAnomalies]
  );
  const floors = useMemo(() => floorsOf(initialAnomalies), [initialAnomalies]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const selectedCount = selected.size;

  function updateFilter<K extends keyof AnomalyFilters>(key: K, value: AnomalyFilters[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** Apply a change locally, persist it, and roll back if the server refuses. */
  function persist(
    ids: string[],
    change: Partial<Anomaly>,
    save: () => Promise<ActionResult<unknown>>,
    success?: string
  ) {
    const idSet = new Set(ids);
    const before = items.filter((a) => idSet.has(a.id));
    setItems((list) => list.map((a) => (idSet.has(a.id) ? { ...a, ...change } : a)));
    startTransition(async () => {
      const res = await save();
      if (res.ok) {
        if (success) setNotice({ tone: "ok", text: success });
      } else {
        const restore = new Map(before.map((a) => [a.id, a]));
        setItems((list) => list.map((a) => restore.get(a.id) ?? a));
        setNotice({ tone: "error", text: res.error });
      }
    });
  }

  function setStatus(id: string, status: ReviewStatus) {
    persist([id], { status }, () => setAnomalyStatus([id], status));
  }

  function markSelectedReviewed() {
    const ids = [...selected];
    persist(ids, { status: "reviewed" }, () => setAnomalyStatus(ids, "reviewed"), `Marked ${ids.length} as reviewed`);
    setSelected(new Set());
  }

  function assignSelected(inv: Investigator | null) {
    const ids = [...selected];
    persist(
      ids,
      { investigator: inv?.name, investigatorId: inv?.id },
      () => assignInvestigator(ids, inv?.id ?? null),
      inv ? `Assigned ${ids.length} to ${inv.name}` : `Unassigned ${ids.length}`
    );
    setSelected(new Set());
  }

  return (
    <div className="space-y-4.5">
      <AnomalyFiltersBar filters={filters} onChange={updateFilter} dateOptions={dates} floors={floors} />

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <p className="text-ink-soft text-[13.5px]" aria-live="polite">
            <span className="text-ink font-bold">{filtered.length}</span> anomalies
            {canReview && (
              <>
                {" · "}
                <span className="text-ink font-bold">{selectedCount}</span> selected
              </>
            )}
            {notice && (
              <span
                className={notice.tone === "ok" ? "text-teal ml-2 font-semibold" : "text-risk-high ml-2 font-semibold"}
              >
                · {notice.text}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {canReview && (
              <>
                <Button
                  variant="outline"
                  className={outlineBtn}
                  disabled={selectedCount === 0 || pending}
                  onClick={markSelectedReviewed}
                >
                  Mark reviewed
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className={outlineBtn} disabled={selectedCount === 0 || pending}>
                      Assign investigator
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="text-subtle text-xs">
                      Assign {selectedCount} selected to
                    </DropdownMenuLabel>
                    {investigators.map((inv) => (
                      <DropdownMenuItem key={inv.id} onSelect={() => assignSelected(inv)}>
                        {inv.name}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => assignSelected(null)}>Unassign</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            )}
            <Button
              onClick={() => downloadCsv("anomaly-reports.csv", anomaliesToCsv(filtered))}
              disabled={filtered.length === 0}
              className="bg-teal hover:bg-teal-hover h-9 gap-1.5 rounded-lg px-3.5 text-[13.5px] font-semibold"
            >
              <Download className="size-4" />
              Export all
            </Button>
          </div>
        </div>

        <div className="border-hairline border-t">
          <AnomalyTable
            rows={visible}
            selected={selected}
            onToggle={toggle}
            onSetStatus={setStatus}
            canReview={canReview}
          />
        </div>

        <div className="border-hairline flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4">
          <p className="text-ink-soft text-[13px]">
            {filtered.length === 0
              ? "No anomalies"
              : `Showing ${start + 1}–${start + visible.length} of ${filtered.length}`}
          </p>
          <Pagination page={current} pageCount={pageCount} onPageChange={setPage} />
        </div>
      </Panel>
    </div>
  );
}
