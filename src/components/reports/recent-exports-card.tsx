"use client";

import { Download } from "lucide-react";

import { Panel } from "@/components/shared/panel";
import { cn } from "@/lib/utils";

export interface ExportRecord {
  id: string;
  filename: string;
  /** Display timestamp, e.g. "Nov 30 · 5:12 PM". */
  at: string;
  by: string;
  scope?: string;
  /** Present for files generated in this session. */
  blob?: Blob;
}

export function RecentExportsCard({
  exports,
  onDownload,
}: {
  exports: ExportRecord[];
  onDownload: (record: ExportRecord) => void;
}) {
  return (
    <Panel className="p-5">
      <h2 className="text-ink text-[16px] font-bold">Recent exports</h2>
      <ul className="divide-hairline border-hairline mt-3 divide-y border-b">
        {exports.map((e) => {
          const available = Boolean(e.blob);
          return (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-ink truncate text-[13.5px] font-semibold">{e.filename}</p>
                {e.scope && <p className="text-subtle text-[12px]">{e.scope}</p>}
              </div>
              <span className="text-subtle text-[12.5px]">
                {e.at} · {e.by}
              </span>
              <button
                type="button"
                onClick={() => onDownload(e)}
                disabled={!available}
                title={available ? `Download ${e.filename}` : "Archived export — kept on the server, not in this browser session"}
                aria-label={`Download ${e.filename}`}
                className={cn(
                  "border-input text-ink flex size-8 items-center justify-center rounded-lg border bg-white",
                  available ? "hover:bg-slate-50" : "cursor-not-allowed opacity-45"
                )}
              >
                <Download className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
