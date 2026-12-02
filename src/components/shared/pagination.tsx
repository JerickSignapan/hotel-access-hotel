import { cn } from "@/lib/utils";

const base =
  "border-input text-ink flex h-[34px] min-w-[34px] items-center justify-center rounded-lg border bg-white px-3 text-[13.5px] font-medium transition-colors hover:bg-slate-50 disabled:pointer-events-none disabled:opacity-50";

/** Previous · numbered window · Next, as in the table footers of the design. */
export function Pagination({
  page,
  pageCount,
  onPageChange,
  windowSize = 5,
  className,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  windowSize?: number;
  className?: string;
}) {
  const count = Math.max(1, pageCount);
  const size = Math.min(windowSize, count);
  const start = Math.min(Math.max(1, page - Math.floor(size / 2)), count - size + 1);
  const pages = Array.from({ length: size }, (_, i) => start + i);

  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <button
        type="button"
        className={cn(base, "px-3.5")}
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
      >
        Previous
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          aria-current={p === page ? "page" : undefined}
          onClick={() => onPageChange(p)}
          className={cn(
            base,
            "px-0",
            p === page && "bg-teal border-teal hover:bg-teal-hover font-semibold text-white"
          )}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        className={cn(base, "px-3.5")}
        onClick={() => onPageChange(page + 1)}
        disabled={page >= count}
      >
        Next
      </button>
    </nav>
  );
}
