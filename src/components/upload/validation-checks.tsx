import { Check, X } from "lucide-react";

import type { ValidationCheck } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ValidationChecks({ checks }: { checks: ValidationCheck[] }) {
  return (
    <dl className="bg-surface-muted grid gap-x-6 gap-y-3 rounded-lg px-4 py-3.5 sm:grid-cols-2">
      {checks.map((c) => (
        <div key={c.label} className="flex gap-2.5">
          <StatusDot level={c.level} />
          <div className="min-w-0 text-[13.5px] leading-[1.4]">
            <dt className="text-ink-soft">{c.label}</dt>
            <dd className="text-ink font-semibold">{c.value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

function StatusDot({ level }: { level: ValidationCheck["level"] }) {
  const label = level === "ok" ? "Passed" : level === "warn" ? "Warning" : "Error";
  return (
    <span
      aria-label={label}
      className={cn(
        "mt-px flex size-[18px] shrink-0 items-center justify-center rounded-full",
        level === "ok" && "bg-ok-soft text-[#16a34a]",
        level === "warn" && "bg-risk-medium-soft text-risk-medium-text",
        level === "error" && "bg-risk-high-soft text-risk-high"
      )}
    >
      {level === "ok" && <Check className="size-3" strokeWidth={3} />}
      {level === "warn" && <span className="text-[11px] leading-none font-bold">!</span>}
      {level === "error" && <X className="size-3" strokeWidth={3} />}
    </span>
  );
}
