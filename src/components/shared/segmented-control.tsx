"use client";

import { cn } from "@/lib/utils";

/** Pill-style tab switcher (e.g. Dec 1 / Dec 2 / Dec 3, Low / Balanced / High). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  "aria-label": ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  "aria-label"?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn("inline-flex items-center rounded-lg bg-[#eef1f5] p-1", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-[30px] rounded-md px-3 text-[13px] font-semibold transition-colors",
              active
                ? "text-ink bg-white shadow-[0_1px_2px_rgba(15,23,42,0.1)]"
                : "text-ink-soft hover:text-ink"
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
