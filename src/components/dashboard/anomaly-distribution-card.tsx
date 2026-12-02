import { DonutChart, type DonutSegment } from "@/components/charts/donut-chart";
import { Panel, PanelHeader } from "@/components/shared/panel";

export function AnomalyDistributionCard({ segments }: { segments: DonutSegment[] }) {
  const total = segments.reduce((s, d) => s + d.value, 0);

  return (
    <Panel className="p-[18px]">
      <PanelHeader title="Anomaly distribution" subtitle={`${total} findings by category`} />
      <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:gap-8 sm:pl-3">
        <DonutChart
          segments={segments}
          center={
            <>
              <span className="text-ink text-[26px] leading-none font-bold">{total}</span>
              <span className="text-subtle mt-1 text-[12px]">findings</span>
            </>
          }
        />
        <ul className="w-full flex-1 space-y-[9px]">
          {segments.map((s) => (
            <li key={s.label} className="flex items-center gap-2.5 text-[13.5px]">
              <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: s.color }} />
              <span className="text-ink-soft flex-1">{s.label}</span>
              <span className="text-ink font-semibold tabular-nums">{s.value}</span>
            </li>
          ))}
        </ul>
      </div>
    </Panel>
  );
}
