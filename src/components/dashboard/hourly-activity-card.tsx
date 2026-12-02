import { ColumnChart } from "@/components/charts/column-chart";
import { formatHour, formatHourShort } from "@/components/charts/chart-utils";
import { Panel, PanelHeader } from "@/components/shared/panel";

const HOUR_LABELS = [
  { index: 0, label: "12 AM" },
  { index: 6, label: "6 AM" },
  { index: 12, label: "12 PM" },
  { index: 18, label: "6 PM" },
  { index: 23, label: "11 PM" },
];

export function HourlyActivityCard({
  data,
  rangeLabel,
  unusualHours,
}: {
  data: number[];
  rangeLabel: string;
  unusualHours: { start: number; end: number };
}) {
  const peakHour = data.indexOf(Math.max(...data));
  const isUnusual = (h: number) => h >= unusualHours.start && h < unusualHours.end;

  return (
    <Panel className="p-[18px]">
      <PanelHeader
        title="Access activity by hour"
        subtitle={`All door openings, ${rangeLabel} combined · peak at ${formatHour(peakHour)}`}
      />
      <ColumnChart
        className="mt-6 h-[214px]"
        data={data}
        xLabels={HOUR_LABELS}
        formatIndex={formatHour}
        colorFor={(_, h) => (isUnusual(h) ? "#c9cfd9" : "var(--teal)")}
      />
      <p className="text-subtle mt-3.5 text-[12.5px]">
        Shaded hours ({formatHourShort(unusualHours.start).replace(" AM", "")}–
        {formatHourShort(unusualHours.end)}) fall inside the configured unusual-hours window.
      </p>
    </Panel>
  );
}
