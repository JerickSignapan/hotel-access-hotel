"use client";

import { FilterField, FilterSelect } from "@/components/shared/filter-field";
import { Panel } from "@/components/shared/panel";
import {
  anomalyCategories,
  reviewStatusLabels,
  type AnomalyFilters,
} from "@/lib/anomaly-query";
import type { DateOption } from "@/lib/date-filter";

type Update = <K extends keyof AnomalyFilters>(key: K, value: AnomalyFilters[K]) => void;

const half = "w-[calc(50%-6px)]";

export function AnomalyFiltersBar({
  filters,
  onChange,
  dateOptions,
  floors,
}: {
  filters: AnomalyFilters;
  onChange: Update;
  dateOptions: DateOption[];
  floors: number[];
}) {
  return (
    <Panel className="px-4 pt-4.5 pb-3.5">
      <div className="flex flex-wrap items-end gap-3">
        <FilterField id="an-search" label="Search" className="w-full sm:w-85.5">
          <input
            id="an-search"
            type="search"
            value={filters.search}
            onChange={(e) => onChange("search", e.target.value)}
            placeholder="Anomaly ID, room, guest or holder"
            className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-9.5 w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]"
          />
        </FilterField>

        <FilterSelect
          id="an-date"
          label="Date range"
          className={`${half} sm:w-50`}
          value={filters.day}
          onValueChange={(v) => onChange("day", v)}
          options={dateOptions}
        />
        <FilterSelect
          id="an-floor"
          label="Floor"
          className={`${half} sm:w-21.25`}
          value={filters.floor}
          onValueChange={(v) => onChange("floor", v)}
          options={[
            { value: "all", label: "All" },
            ...floors.map((f) => ({ value: String(f), label: String(f) })),
          ]}
        />
        <FilterSelect
          id="an-type"
          label="Anomaly type"
          className="w-full sm:w-56.75"
          value={filters.category}
          onValueChange={(v) => onChange("category", v as AnomalyFilters["category"])}
          options={[
            { value: "all", label: "All types" },
            ...anomalyCategories.map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          id="an-risk"
          label="Risk"
          className={`${half} sm:w-22.75`}
          value={filters.risk}
          onValueChange={(v) => onChange("risk", v as AnomalyFilters["risk"])}
          options={[
            { value: "all", label: "All" },
            { value: "high", label: "High" },
            { value: "medium", label: "Medium" },
            { value: "low", label: "Low" },
          ]}
        />
        <FilterSelect
          id="an-card"
          label="Card type"
          className={`${half} sm:w-31`}
          value={filters.cardType}
          onValueChange={(v) => onChange("cardType", v as AnomalyFilters["cardType"])}
          options={[
            { value: "all", label: "All" },
            ...["GUEST", "MASTER", "EMERGENCY", "AUTH"].map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          id="an-status"
          label="Review status"
          className={`${half} sm:w-32`}
          value={filters.status}
          onValueChange={(v) => onChange("status", v as AnomalyFilters["status"])}
          options={[
            { value: "all", label: "All" },
            ...Object.entries(reviewStatusLabels).map(([value, label]) => ({ value, label })),
          ]}
        />
      </div>
    </Panel>
  );
}
