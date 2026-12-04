"use client";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { FilterField, FilterSelect } from "@/components/shared/filter-field";
import { Panel } from "@/components/shared/panel";
import type { AccessLogFilters } from "@/lib/access-log-query";
import type { DateOption } from "@/lib/date-filter";

type Update = <K extends keyof AccessLogFilters>(key: K, value: AccessLogFilters[K]) => void;

export function AccessLogFiltersBar({
  filters,
  onChange,
  onExport,
  exportDisabled,
  dateOptions,
  floors,
}: {
  dateOptions: DateOption[];
  floors: number[];
  filters: AccessLogFilters;
  onChange: Update;
  onExport: () => void;
  exportDisabled: boolean;
}) {
  return (
    <Panel className="px-4 pt-4.5 pb-3.5">
      <div className="flex flex-wrap items-end gap-3">
        <FilterField id="al-search" label="Search" className="w-full sm:w-64">
          <input
            id="al-search"
            type="search"
            value={filters.search}
            onChange={(e) => onChange("search", e.target.value)}
            placeholder="Room, holder or issuer"
            className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-9.5 w-full rounded-lg border bg-white px-3 text-[13.5px] outline-none focus-visible:ring-[3px]"
          />
        </FilterField>

        <FilterSelect
          id="al-date"
          label="Date range"
          className="w-[calc(50%-6px)] sm:w-40"
          value={filters.day}
          onValueChange={(v) => onChange("day", v)}
          options={dateOptions}
        />
        <FilterSelect
          id="al-floor"
          label="Floor"
          className="w-[calc(50%-6px)] sm:w-14.5"
          value={filters.floor}
          onValueChange={(v) => onChange("floor", v)}
          options={[
            { value: "all", label: "All" },
            ...floors.map((f) => ({ value: String(f), label: String(f) })),
          ]}
        />
        <FilterSelect
          id="al-card"
          label="Card type"
          className="w-[calc(50%-6px)] sm:w-31"
          value={filters.cardType}
          onValueChange={(v) => onChange("cardType", v as AccessLogFilters["cardType"])}
          options={[
            { value: "all", label: "All" },
            ...["GUEST", "MASTER", "EMERGENCY", "AUTH"].map((c) => ({ value: c, label: c })),
          ]}
        />
        <FilterSelect
          id="al-holder"
          label="Holder"
          className="w-[calc(50%-6px)] sm:w-30.25"
          value={filters.holderKind}
          onValueChange={(v) => onChange("holderKind", v as AccessLogFilters["holderKind"])}
          options={[
            { value: "all", label: "All holders" },
            { value: "guest", label: "Guests" },
            { value: "staff", label: "Staff" },
            { value: "unknown", label: "Unknown / blank" },
          ]}
        />

        <div className="flex h-9.5 items-center gap-3.5 pl-1">
          <CheckboxLabel
            id="al-flagged"
            label="Only flagged"
            checked={filters.onlyFlagged}
            onCheckedChange={(v) => onChange("onlyFlagged", v)}
          />
          <CheckboxLabel
            id="al-normal"
            label="Only normal"
            checked={filters.onlyNormal}
            onCheckedChange={(v) => onChange("onlyNormal", v)}
          />
        </div>

        <Button
          onClick={onExport}
          disabled={exportDisabled}
          className="bg-teal hover:bg-teal-hover ml-auto h-9.5 rounded-lg px-3.5 text-[13.5px] font-semibold"
        >
          Export filtered
        </Button>
      </div>
    </Panel>
  );
}

function CheckboxLabel({
  id,
  label,
  checked,
  onCheckedChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="text-ink-soft flex cursor-pointer items-center gap-2 text-[13.5px]">
      <Checkbox
        id={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="border-input size-4 bg-white"
      />
      {label}
    </label>
  );
}
