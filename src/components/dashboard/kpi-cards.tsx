import {
  Activity,
  Clock,
  DoorClosed,
  KeyRound,
  ShieldAlert,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";

import { Sparkline } from "@/components/charts/sparkline";
import type { Kpi, KpiTone } from "@/lib/mock-data/dashboard";
import { cn } from "@/lib/utils";

const toneStyles: Record<KpiTone, { tile: string; stroke: string }> = {
  teal: { tile: "bg-teal-soft text-teal", stroke: "var(--teal)" },
  orange: { tile: "bg-risk-medium-soft text-risk-medium-text", stroke: "var(--risk-medium)" },
  red: { tile: "bg-risk-high-soft text-risk-high", stroke: "var(--risk-high)" },
  navy: { tile: "bg-[#e6eaf1] text-[#1e3a6e]", stroke: "#1e3a6e" },
};

const chipStyles: Record<Kpi["chip"]["tone"], string> = {
  neutral: "bg-secondary text-ink",
  orange: "bg-risk-medium-soft text-risk-medium-text",
  red: "bg-risk-high-soft text-risk-high",
};

const kpiIcons: Record<string, LucideIcon> = {
  events: Activity,
  anomalies: TriangleAlert,
  "high-risk": ShieldAlert,
  rooms: DoorClosed,
  vacant: KeyRound,
  "post-checkout": Clock,
};

export function KpiCard({ kpi }: { kpi: Kpi }) {
  const tone = toneStyles[kpi.tone];
  const Icon = kpiIcons[kpi.id] ?? Activity;

  return (
    <div className="border-hairline flex min-h-[172px] flex-col rounded-xl border bg-white p-4">
      <div className="flex items-start justify-between gap-2">
        <span className={cn("flex size-9 items-center justify-center rounded-lg", tone.tile)}>
          <Icon className="size-[18px]" strokeWidth={2} />
        </span>
        <Sparkline data={kpi.trend} color={tone.stroke} />
      </div>
      <p className="text-ink mt-3 text-[30px] leading-none font-bold tracking-tight">
        {kpi.value}
      </p>
      <div className="mt-3 flex items-center gap-2">
        <p className="text-subtle flex-1 text-[13.5px] leading-[1.45]">{kpi.label}</p>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-[3px] text-[12px] font-semibold whitespace-nowrap",
            chipStyles[kpi.chip.tone]
          )}
        >
          {kpi.chip.text}
        </span>
      </div>
    </div>
  );
}

export function KpiGrid({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="grid grid-cols-1 gap-[18px] min-[420px]:grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">
      {kpis.map((k) => (
        <KpiCard key={k.id} kpi={k} />
      ))}
    </div>
  );
}
