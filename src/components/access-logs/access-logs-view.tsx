"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Panel } from "@/components/shared/panel";
import { Pagination } from "@/components/shared/pagination";
import type { AccessLogFilters, SortKey, SortState } from "@/lib/access-log-query";
import type { DateOption } from "@/lib/date-filter";
import type { AccessLogEntry } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccessLogFiltersBar } from "./access-log-filters";
import { AccessLogTable } from "./access-log-table";

/**
 * Access Logs: the server filters, sorts and pages (a year of door events is too
 * many to send to the browser); every choice here is kept in the URL.
 */
export function AccessLogsView({
  rows,
  filters,
  sort,
  page,
  pageCount,
  matching,
  total,
  pageSize,
  dateOptions,
  floors,
}: {
  rows: AccessLogEntry[];
  filters: AccessLogFilters;
  sort: SortState;
  page: number;
  pageCount: number;
  matching: number;
  total: number;
  pageSize: number;
  dateOptions: DateOption[];
  floors: number[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  // The search box updates the URL after a short pause, not on every key.
  const [search, setSearch] = useState(filters.search);
  const timer = useRef<number | null>(null);
  useEffect(() => setSearch(filters.search), [filters.search]);

  function go(changes: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === "" || v === "all") next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete("page");
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function updateFilter<K extends keyof AccessLogFilters>(key: K, value: AccessLogFilters[K]) {
    switch (key) {
      case "search":
        setSearch(value as string);
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => go({ q: (value as string).trim() }), 350);
        return;
      case "day":
        return go({ day: value as string });
      case "floor":
        return go({ floor: value as string });
      case "cardType":
        return go({ card: value as string });
      case "holderKind":
        return go({ holder: value as string });
      // "Only flagged" and "Only normal" are mutually exclusive.
      case "onlyFlagged":
        return go({ show: value ? "flagged" : filters.onlyNormal ? "normal" : null });
      case "onlyNormal":
        return go({ show: value ? "normal" : filters.onlyFlagged ? "flagged" : null });
    }
  }

  function toggleSort(key: SortKey) {
    const dir = sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : key === "openTime" ? "desc" : "asc";
    go({ sort: key === "openTime" ? null : key, dir: dir === "desc" && key === "openTime" ? null : dir });
  }

  const first = (page - 1) * pageSize;
  const exportHref = `${pathname}/export${params.toString() ? `?${params.toString()}` : ""}`;

  return (
    <div className="space-y-4.5">
      <AccessLogFiltersBar
        filters={{ ...filters, search }}
        onChange={updateFilter}
        dateOptions={dateOptions}
        floors={floors}
        exportDisabled={matching === 0}
        onExport={() => window.location.assign(exportHref)}
      />

      <Panel className={cn("overflow-hidden transition-opacity", pending && "opacity-60")}>
        <AccessLogTable rows={rows} sort={sort} onSort={toggleSort} />
        <div className="border-hairline flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4">
          <p className="text-ink-soft text-[13px]">
            {matching === 0
              ? "No records"
              : `Showing ${(first + 1).toLocaleString()}–${(first + rows.length).toLocaleString()} of ${matching.toLocaleString()} records`}
            {matching !== total && ` · ${total.toLocaleString()} in the report`}
          </p>
          <Pagination page={page} pageCount={pageCount} onPageChange={(p) => go({ page: p > 1 ? String(p) : null }, false)} />
        </div>
      </Panel>
    </div>
  );
}
