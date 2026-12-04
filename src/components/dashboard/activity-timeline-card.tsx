"use client";

import { useState } from "react";

import { AreaChart } from "@/components/charts/area-chart";
import { formatHour } from "@/components/charts/chart-utils";
import { Panel, PanelHeader } from "@/components/shared/panel";
import { SegmentedControl } from "@/components/shared/segmented-control";

const HOUR_LABELS = [
  { index: 0, label: "12 AM" },
  { index: 6, label: "6 AM" },
  { index: 12, label: "12 PM" },
  { index: 18, label: "6 PM" },
  { index: 23, label: "11 PM" },
];

export function ActivityTimelineCard({
  byDay,
  year,
}: {
  byDay: Record<string, number[]>;
  year: number;
}) {
  const days = Object.keys(byDay);
  const [day, setDay] = useState(days[days.length - 1]);
  const data = byDay[day];
  const total = data.reduce((s, v) => s + v, 0);

  return (
    <Panel className="p-4.5">
      <PanelHeader
        title="Door access activity timeline"
        subtitle={`Door openings per hour · ${day}, ${year} · ${total.toLocaleString()} event${total === 1 ? "" : "s"}`}
        action={
          <SegmentedControl
            aria-label="Day"
            options={days.map((d) => ({ value: d, label: d }))}
            value={day}
            onChange={setDay}
          />
        }
      />
      <AreaChart
        className="mt-4"
        data={data}
        yMax={Math.max(70, Math.ceil(Math.max(...data) / 10) * 10)}
        xLabels={HOUR_LABELS}
        formatIndex={formatHour}
      />
    </Panel>
  );
}
