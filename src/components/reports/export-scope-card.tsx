"use client";

import type { ReactNode } from "react";

import { NativeSelect } from "@/components/ui/native-select";
import { Panel } from "@/components/shared/panel";
import { anomalyCategories, reviewStatusLabels } from "@/lib/anomaly-query";
import type { ExportScope } from "@/lib/report/report-model";

type Kind = ExportScope["kind"];

const options: { kind: Kind; label: string }[] = [
  { kind: "all", label: "Export all anomalies" },
  { kind: "high", label: "Export high-risk only" },
  { kind: "room", label: "Export by room" },
  { kind: "date", label: "Export by date" },
  { kind: "filtered", label: "Export filtered results" },
];

export function defaultScope(kind: Kind, rooms: string[]): ExportScope {
  switch (kind) {
    case "all":
      return { kind };
    case "high":
      return { kind };
    case "room":
      return { kind, room: rooms[0] };
    case "date":
      return { kind, day: 3 };
    case "filtered":
      return { kind, risk: "all", status: "new", category: "all" };
  }
}

export function ExportScopeCard({
  scope,
  onChange,
  rooms,
  matchCount,
}: {
  scope: ExportScope;
  onChange: (scope: ExportScope) => void;
  /** Rooms that have findings. */
  rooms: string[];
  /** Findings included by the current scope. */
  matchCount: number;
}) {
  return (
    <Panel className="p-5">
      <h2 className="text-ink text-[16px] font-bold">Export scope</h2>
      <fieldset className="mt-4">
        <legend className="sr-only">Export scope</legend>
        <ul className="space-y-[22px]">
          {options.map((o) => {
            const checked = scope.kind === o.kind;
            return (
              <li key={o.kind}>
                <label className="text-ink flex cursor-pointer items-center gap-3 text-[13.5px]">
                  <input
                    type="radio"
                    name="export-scope"
                    checked={checked}
                    onChange={() => onChange(defaultScope(o.kind, rooms))}
                    className="accent-teal size-[18px] cursor-pointer"
                  />
                  {o.label}
                </label>
                {checked && o.kind !== "all" && o.kind !== "high" && (
                  <div className="mt-2.5 ml-[30px] flex flex-wrap gap-2">
                    <ScopeControls scope={scope} onChange={onChange} rooms={rooms} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p className="text-subtle mt-5 text-[12.5px]" aria-live="polite">
        {matchCount} of the audit’s findings are included in this scope.
      </p>
    </Panel>
  );
}

function Mini({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-subtle text-[11px] font-medium tracking-wider uppercase">{label}</span>
      {children}
    </label>
  );
}

function ScopeControls({
  scope,
  onChange,
  rooms,
}: {
  scope: ExportScope;
  onChange: (scope: ExportScope) => void;
  rooms: string[];
}) {
  if (scope.kind === "room") {
    return (
      <Mini label="Room">
        <NativeSelect
          wrapperClassName="w-[120px]"
          className="h-9"
          value={scope.room}
          onChange={(e) => onChange({ ...scope, room: e.target.value })}
        >
          {rooms.map((r) => (
            <option key={r} value={r}>
              Room {r}
            </option>
          ))}
        </NativeSelect>
      </Mini>
    );
  }
  if (scope.kind === "date") {
    return (
      <Mini label="Date">
        <NativeSelect
          wrapperClassName="w-[140px]"
          className="h-9"
          value={scope.day}
          onChange={(e) => onChange({ ...scope, day: Number(e.target.value) })}
        >
          {[1, 2, 3].map((d) => (
            <option key={d} value={d}>
              Dec {d}, 2026
            </option>
          ))}
        </NativeSelect>
      </Mini>
    );
  }
  if (scope.kind === "filtered") {
    return (
      <>
        <Mini label="Risk">
          <NativeSelect
            wrapperClassName="w-[110px]"
            className="h-9"
            value={scope.risk}
            onChange={(e) => onChange({ ...scope, risk: e.target.value as typeof scope.risk })}
          >
            <option value="all">All</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </NativeSelect>
        </Mini>
        <Mini label="Review status">
          <NativeSelect
            wrapperClassName="w-[150px]"
            className="h-9"
            value={scope.status}
            onChange={(e) => onChange({ ...scope, status: e.target.value as typeof scope.status })}
          >
            <option value="all">All</option>
            {Object.entries(reviewStatusLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </Mini>
        <Mini label="Category">
          <NativeSelect
            wrapperClassName="w-[220px]"
            className="h-9"
            value={scope.category}
            onChange={(e) =>
              onChange({ ...scope, category: e.target.value as typeof scope.category })
            }
          >
            <option value="all">All categories</option>
            {anomalyCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </Mini>
      </>
    );
  }
  return null;
}
