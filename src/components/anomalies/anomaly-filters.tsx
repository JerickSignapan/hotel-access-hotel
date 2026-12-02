"use client";

import { FilterField, FilterSelect } from "@/components/shared/filter-field";
import { Panel } from "@/components/shared/panel";
import {
  anomalyCategories,
  reviewStatusLabels,
  type AnomalyFilters,
} from "@/lib/anomaly-query";

type Update = <K extends keyof AnomalyFilters>(key: K, value: AnomalyFilters[K]) => void;

const half = "w-[calc(50%-6px)]";

export function AnomalyFiltersBar({
  filters,
  onChange,
}: {
  filters: AnomalyFilters;
  onChange: Update;
}) {
  return (
    <Panel className="px-4 pt-[18px] pb-[14px]">
      <div className="flex flex-wrap items-end gap-3">
        <FilterField id="an-search" label="Search" className="w-full sm:w-[342px]">
          <input
            id="an-search"
            type="search"
            value={filters.search}
            onChange={(e) => onChange("search", e.target.value)}
            placeholder="Anomaly ID, room, guest or holder"
            className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-[38px] w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]"
          />
        </FilterField>

        <FilterSelect
          id="an-date"
          label="Date range"
          className={`${half} sm:w-[168px]`}
          value={filters.day}
          onValueChange={(v) => onChange("day", v)}
          options={[
            { value: "all", label: "Dec 1 – Dec 3, 2026" },
            { value: "1", label: "Dec 1, 2026" },
            { value: "2", label: "Dec 2, 2026" },
            { value: "3", label: "Dec 3, 2026" },
          ]}
        />
        <FilterSelect
          id="an-floor"
          label="Floor"
          className={`${half} sm:w-[85px]`}
          value={filters.floor}
          onValueChange={(v) => onChange("floor", v)}
          options={[
            { value: "all", label: "All" },
            ...[2, 3, 4, 5].map((f) => ({ value: String(f), label: String(f) })),
          ]}
        />
        <FilterSelect
          id="an-type"
          label="Anomaly type"
          className="w-full sm:w-[227px]"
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
          className={`${half} sm:w-[91px]`}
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
          className={`${half} sm:w-[124px]`}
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
          className={`${half} sm:w-[128px]`}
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
