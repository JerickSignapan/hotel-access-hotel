import type { ReactNode } from "react";

import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";

export interface FilterOption {
  value: string;
  label: string;
}

/**
 * Labelled dropdown used in the filter bars across pages.
 * Uncontrolled by default; pass `value` + `onValueChange` to control it.
 */
export function FilterSelect({
  id,
  label,
  options,
  defaultValue,
  value,
  onValueChange,
  className,
}: {
  id: string;
  label: string;
  options: FilterOption[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}) {
  const controlled = value !== undefined;
  return (
    <FilterField id={id} label={label} className={className}>
      <NativeSelect
        id={id}
        {...(controlled
          ? { value, onChange: (e) => onValueChange?.(e.target.value) }
          : { defaultValue: defaultValue ?? options[0]?.value })}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </FilterField>
  );
}

export function FilterField({
  id,
  label,
  className,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-ink-soft text-[12.5px] font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}
