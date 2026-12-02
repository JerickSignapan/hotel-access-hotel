import { linePath, toPoints } from "./chart-utils";

/** Small trend line shown in the corner of KPI cards. */
export function Sparkline({
  data,
  color,
  width = 86,
  height = 26,
}: {
  data: number[];
  color: string;
  width?: number;
  height?: number;
}) {
  const points = toPoints(data, width - 4, height, { padY: 2 }).map(
    ([x, y]) => [x + 2, y] as [number, number]
  );
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      aria-hidden
    >
      <path
        d={linePath(points)}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
