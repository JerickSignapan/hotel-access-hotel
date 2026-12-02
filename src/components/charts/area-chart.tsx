"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { smoothPath, toPoints } from "./chart-utils";

interface AreaChartProps {
  data: number[];
  /** Upper bound of the y-axis; ticks are drawn at 0, max/2 and max. */
  yMax: number;
  xLabels: { index: number; label: string }[];
  /** Tooltip label for a data index. */
  formatIndex?: (index: number) => string;
  color?: string;
  className?: string;
}

const VB_W = 1000;
const VB_H = 100;

/**
 * Responsive single-series area chart. The SVG stretches to its box
 * (non-scaling strokes keep the line crisp); labels are HTML.
 */
export function AreaChart({
  data,
  yMax,
  xLabels,
  formatIndex = (i) => String(i),
  color = "var(--teal)",
  className,
}: AreaChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const points = toPoints(data, VB_W, VB_H, { min: 0, max: yMax });
  const line = smoothPath(points);
  const area = `${line} L${VB_W},${VB_H} L0,${VB_H} Z`;
  const ticks = [yMax, yMax / 2, 0];
  const last = data.length - 1;

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    setHover(Math.max(0, Math.min(last, Math.round(ratio * last))));
  }

  return (
    <div className={cn("flex h-[200px] flex-col", className)}>
      <div className="flex min-h-0 flex-1">
        {/* Y axis */}
        <div className="text-subtle relative w-8 shrink-0 text-[11px]">
          {ticks.map((t, i) => (
            <span
              key={t}
              className="absolute right-2.5 -translate-y-1/2"
              style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
            >
              {t}
            </span>
          ))}
        </div>

        {/* Plot */}
        <div
          className="relative flex-1"
          onPointerMove={handleMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t, i) => (
            <div
              key={t}
              className={cn(
                "absolute inset-x-0 border-t",
                t === 0 ? "border-[#cfd6e0]" : "border-[#edf0f4]"
              )}
              style={{ top: `${(i / (ticks.length - 1)) * 100}%` }}
            />
          ))}

          <svg
            viewBox={`0 0 ${VB_W} ${VB_H}`}
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            <path d={area} fill={color} fillOpacity={0.08} />
            <path
              d={line}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {hover !== null && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#9aa5b5]"
                style={{ left: `${(hover / last) * 100}%` }}
              />
              <div
                className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
                style={{
                  left: `${(hover / last) * 100}%`,
                  top: `${(1 - data[hover] / yMax) * 100}%`,
                  background: color,
                }}
              />
              <div
                className="bg-ink pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full rounded-md px-2 py-1 text-[11.5px] whitespace-nowrap text-white shadow"
                style={{ left: `${(hover / last) * 100}%` }}
              >
                {formatIndex(hover)} · <span className="font-semibold">{data[hover]}</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* X axis */}
      <div className="text-subtle relative mt-2 ml-8 h-4 text-[11px]">
        {xLabels.map(({ index, label }) => (
          <span
            key={index}
            className={cn(
              "absolute whitespace-nowrap",
              index === 0 ? "" : index === last ? "-translate-x-full" : "-translate-x-1/2"
            )}
            style={{ left: `${(index / last) * 100}%` }}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
