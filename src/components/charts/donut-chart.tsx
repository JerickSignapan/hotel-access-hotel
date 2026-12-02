import type { ReactNode } from "react";

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function arcPath(cx: number, cy: number, rOuter: number, rInner: number, start: number, end: number) {
  const large = end - start > 180 ? 1 : 0;
  const [x1, y1] = polar(cx, cy, rOuter, start);
  const [x2, y2] = polar(cx, cy, rOuter, end);
  const [x3, y3] = polar(cx, cy, rInner, end);
  const [x4, y4] = polar(cx, cy, rInner, start);
  return [
    `M${x1},${y1}`,
    `A${rOuter},${rOuter} 0 ${large} 1 ${x2},${y2}`,
    `L${x3},${y3}`,
    `A${rInner},${rInner} 0 ${large} 0 ${x4},${y4}`,
    "Z",
  ].join(" ");
}

/** Donut with hairline gaps between segments, starting at 12 o'clock. */
export function DonutChart({
  segments,
  size = 156,
  thickness = 24,
  gapDeg = 1.6,
  center,
}: {
  segments: DonutSegment[];
  size?: number;
  thickness?: number;
  gapDeg?: number;
  center?: ReactNode;
}) {
  const total = segments.reduce((s, d) => s + d.value, 0) || 1;
  const c = size / 2;
  const rOuter = c - 1;
  const rInner = rOuter - thickness;

  let cursor = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((s) => {
      const sweep = (s.value / total) * 360;
      const start = cursor + gapDeg / 2;
      const end = cursor + sweep - gapDeg / 2;
      cursor += sweep;
      return { ...s, d: arcPath(c, c, rOuter, rInner, start, end) };
    });

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        {arcs.map((a) => (
          <path key={a.label} d={a.d} fill={a.color}>
            <title>{`${a.label}: ${a.value}`}</title>
          </path>
        ))}
      </svg>
      {center ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">{center}</div>
      ) : null}
    </div>
  );
}
