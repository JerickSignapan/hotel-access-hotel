import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** White bordered card used for every content block in the design. */
export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("border-hairline rounded-xl border bg-white", className)}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-3", className)}>
      <div className="min-w-0">
        <h2 className="text-ink text-[16.5px] leading-snug font-bold">{title}</h2>
        {subtitle ? <p className="text-subtle mt-0.5 text-[12.5px]">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
