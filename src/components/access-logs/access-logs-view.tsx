"use client";

import { useMemo, useState } from "react";

import { Panel } from "@/components/shared/panel";
import { Pagination } from "@/components/shared/pagination";
import {
  accessLogsToCsv,
  defaultAccessLogFilters,
  filterAccessLogs,
  sortAccessLogs,
  type AccessLogFilters,
  type SortKey,
  type SortState,
} from "@/lib/access-log-query";
import { dateOptions, floorsOf } from "@/lib/date-filter";
import { downloadCsv } from "@/lib/download";
import type { AccessLogEntry } from "@/lib/types";
import { AccessLogFiltersBar } from "./access-log-filters";
import { AccessLogTable } from "./access-log-table";

const PAGE_SIZE = 12;

export function AccessLogsView({
  logs,
  period,
}: {
  logs: AccessLogEntry[];
  /** Analysed dates; events outside them show as "Not analysed". */
  period: { from: string; to: string };
}) {
  const dates = useMemo(() => dateOptions(logs.map((l) => l.openTime), { short: true, focus: period }), [logs, period]);
  const floors = useMemo(() => floorsOf(logs), [logs]);
  const [filters, setFilters] = useState<AccessLogFilters>(defaultAccessLogFilters);
  const [sort, setSort] = useState<SortState>({ key: "openTime", dir: "desc" });
  const [page, setPage] = useState(1);

  const filtered = useMemo(
    () => sortAccessLogs(filterAccessLogs(logs, filters), sort),
    [logs, filters, sort]
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const start = (current - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);

  function updateFilter<K extends keyof AccessLogFilters>(key: K, value: AccessLogFilters[K]) {
    setFilters((f) => {
      const next = { ...f, [key]: value };
      // "Only flagged" and "Only normal" are mutually exclusive.
      if (key === "onlyFlagged" && value) next.onlyNormal = false;
      if (key === "onlyNormal" && value) next.onlyFlagged = false;
      return next;
    });
    setPage(1);
  }

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "openTime" ? "desc" : "asc" }
    );
    setPage(1);
  }

  return (
    <div className="space-y-4.5">
      <AccessLogFiltersBar
        filters={filters}
        onChange={updateFilter}
        dateOptions={dates}
        floors={floors}
        exportDisabled={filtered.length === 0}
        onExport={() => downloadCsv("access-logs-filtered.csv", accessLogsToCsv(filtered))}
      />

      <Panel className="overflow-hidden">
        <AccessLogTable rows={visible} sort={sort} onSort={toggleSort} />
        <div className="border-hairline flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4">
          <p className="text-ink-soft text-[13px]">
            {filtered.length === 0
              ? "No records"
              : `Showing ${start + 1}–${start + visible.length} of ${filtered.length.toLocaleString()} records`}
            {filtered.length !== logs.length && ` · ${logs.length.toLocaleString()} in the report`}
          </p>
          <Pagination page={current} pageCount={pageCount} onPageChange={setPage} />
        </div>
      </Panel>
    </div>
  );
}
