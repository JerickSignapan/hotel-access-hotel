"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

/** Accessible on/off toggle (role="switch") styled to the design's teal pill. */
function Switch({
  checked,
  onCheckedChange,
  className,
  ...props
}: Omit<React.ComponentProps<"button">, "onChange"> & {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-[22px] w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors outline-none",
        "focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        checked ? "bg-teal" : "bg-[#cbd2dc]",
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "block size-[18px] rounded-full bg-white shadow-sm transition-transform",
          checked ? "translate-x-[20px]" : "translate-x-[2px]"
        )}
      />
    </button>
  );
}

export { Switch };
