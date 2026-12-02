"use client";

import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

export function ExecutiveSummaryCard({
  text,
  auditId,
  confidence,
}: {
  text: string;
  auditId: string;
  confidence: string;
}) {
  const [regenerating, setRegenerating] = useState(false);

  function regenerate() {
    setRegenerating(true);
    window.setTimeout(() => setRegenerating(false), 1200);
  }

  return (
    <section className="bg-nav flex flex-col rounded-xl p-5 text-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-7 items-center justify-center rounded-md bg-[#13857a]">
            <Sparkles className="size-4" />
          </span>
          <h2 className="text-[16px] font-bold">AI executive summary</h2>
        </div>
        <button
          type="button"
          onClick={regenerate}
          disabled={regenerating}
          className="flex h-8 items-center gap-1.5 rounded-lg border border-white/25 px-3 text-[12.5px] font-semibold text-white hover:bg-white/10 disabled:opacity-70"
        >
          <RefreshCw className={cn("size-3.5", regenerating && "animate-spin")} />
          {regenerating ? "Regenerating…" : "Regenerate summary"}
        </button>
      </div>

      <p
        className={cn(
          "mt-4 flex-1 text-[14.5px] leading-[1.6] text-[#dbe3ef] transition-opacity",
          regenerating && "opacity-40"
        )}
        aria-busy={regenerating}
      >
        {text}
      </p>

      <p className="text-nav-muted mt-4 text-[12px]">
        Generated from {auditId} · Confidence: {confidence} · Findings need human verification
        before any action.
      </p>
    </section>
  );
}
