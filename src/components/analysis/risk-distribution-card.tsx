import { riskColor } from "@/components/shared/badges";
import { Panel, PanelHeader } from "@/components/shared/panel";
import type { Anomaly, RiskLevel } from "@/lib/types";

const RISKS: { risk: RiskLevel; label: string }[] = [
  { risk: "high", label: "High" },
  { risk: "medium", label: "Medium" },
  { risk: "low", label: "Low" },
];

export function RiskDistributionCard({
  findings,
  normal,
}: {
  findings: Anomaly[];
  normal: { events: number; share: string };
}) {
  const bands = RISKS.map((r) => {
    const inBand = findings.filter((f) => f.risk === r.risk);
    return {
      ...r,
      count: inBand.length,
      events: inBand.reduce((s, f) => s + f.evidenceCount, 0),
    };
  });
  const total = findings.length || 1;

  return (
    <Panel className="p-5">
      <PanelHeader title="Risk distribution" />

      <div className="mt-4 flex h-3 overflow-hidden rounded-full" role="img" aria-label="Findings by risk level">
        {bands.map((b) => (
          <div
            key={b.risk}
            style={{ width: `${(b.count / total) * 100}%`, background: riskColor[b.risk] }}
          />
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {bands.map((b) => (
          <LegendItem
            key={b.risk}
            color={riskColor[b.risk]}
            label={b.label}
            value={String(b.count)}
            sub={`${b.events} events`}
          />
        ))}
        <LegendItem
          color="#22c55e"
          label="Normal"
          value={normal.events.toLocaleString()}
          sub={normal.share}
        />
      </dl>
    </Panel>
  );
}

function LegendItem({
  color,
  label,
  value,
  sub,
}: {
  color: string;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div>
      <dt className="text-ink-soft flex items-center gap-1.5 text-[12.5px]">
        <span className="size-2 rounded-full" style={{ background: color }} />
        {label}
      </dt>
      <dd className="text-ink mt-1 text-[22px] leading-tight font-bold">{value}</dd>
      <dd className="text-subtle text-[12px]">{sub}</dd>
    </div>
  );
}
