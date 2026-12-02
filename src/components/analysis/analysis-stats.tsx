import type { AnalysisStat } from "@/lib/mock-data/analysis";
import { cn } from "@/lib/utils";

const toneClass: Record<NonNullable<AnalysisStat["tone"]>, string> = {
  ok: "text-ok",
  high: "text-risk-high",
  medium: "text-risk-medium-text",
  low: "text-risk-low-text",
};

export function AnalysisStats({ stats }: { stats: AnalysisStat[] }) {
  return (
    <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fit,minmax(165px,1fr))]">
      {stats.map((s) => (
        <div key={s.label} className="border-hairline rounded-xl border bg-white px-4 py-3.5">
          <p className="text-subtle text-[12.5px] leading-snug">{s.label}</p>
          <p
            className={cn(
              "mt-2 text-[26px] leading-none font-bold tracking-tight",
              s.tone ? toneClass[s.tone] : "text-ink"
            )}
          >
            {s.value}
          </p>
        </div>
      ))}
    </div>
  );
}
