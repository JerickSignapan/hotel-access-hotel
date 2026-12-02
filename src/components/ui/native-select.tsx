import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Compact native <select> styled to match the design's filter dropdowns.
 * Native select keeps keyboard/mobile behavior and form semantics for free.
 */
function NativeSelect({
  className,
  wrapperClassName,
  children,
  ...props
}: React.ComponentProps<"select"> & { wrapperClassName?: string }) {
  return (
    <div className={cn("relative", wrapperClassName)}>
      <select
        data-slot="native-select"
        className={cn(
          "border-input text-ink h-[38px] w-full cursor-pointer appearance-none truncate rounded-lg border bg-white pr-6 pl-3 text-[13.5px] outline-none",
          "focus-visible:border-ring focus-visible:ring-ring/40 focus-visible:ring-[3px]",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="text-ink pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2"
        strokeWidth={2.25}
      />
    </div>
  );
}

export { NativeSelect };
