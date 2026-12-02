import { cn } from "@/lib/utils";

interface ColumnChartProps {
  data: number[];
  /** Per-bar fill; defaults to teal. */
  colorFor?: (value: number, index: number) => string;
  xLabels: { index: number; label: string }[];
  formatIndex?: (index: number) => string;
  className?: string;
}

/** First/last labels pin to the edges; the rest center under their bar. */
function labelLeft(index: number, count: number) {
  if (index === 0) return "0%";
  if (index === count - 1) return "100%";
  return `${((index + 0.5) / count) * 100}%`;
}

/** Vertical bar chart without a y-axis (values on hover via title). */
export function ColumnChart({
  data,
  colorFor = () => "var(--teal)",
  xLabels,
  formatIndex = (i) => String(i),
  className,
}: ColumnChartProps) {
  const max = Math.max(...data) || 1;
  const last = data.length - 1;

  return (
    <div className={cn("flex h-[200px] flex-col", className)}>
      <div className="flex min-h-0 flex-1 items-end gap-[3px] sm:gap-[5px]">
        {data.map((v, i) => (
          <div
            key={i}
            title={`${formatIndex(i)} · ${v} openings`}
            className="flex-1 rounded-t-[2px] transition-opacity hover:opacity-80"
            style={{ height: `${(v / max) * 100}%`, background: colorFor(v, i) }}
          />
        ))}
      </div>
      <div className="text-subtle relative mt-3 h-4 text-[11px]">
        {xLabels.map(({ index, label }) => (
          <span
            key={index}
            className={cn(
              "absolute whitespace-nowrap",
              index === 0 ? "" : index === last ? "-translate-x-full" : "-translate-x-1/2"
            )}
            style={{ left: labelLeft(index, data.length) }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
