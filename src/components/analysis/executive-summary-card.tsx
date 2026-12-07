"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Sparkles } from "lucide-react";

import type { AuditRun } from "@/lib/mock-data/audits";
import { cn } from "@/lib/utils";
import { regenerateSummary, retryAiExplanations } from "@/server/ai-actions";

export function ExecutiveSummaryCard({
  text,
  auditId,
  confidence,
  ai,
  canRegenerate = false,
  showSource = true,
}: {
  /** Settings → AI → "Show wording source". */
  showSource?: boolean;
  text: string;
  auditId: string;
  confidence: string;
  /** Progress of the background AI wording step, if it has run. */
  ai?: AuditRun["ai"];
  canRegenerate?: boolean;
}) {
  const router = useRouter();
  const [shown, setShown] = useState({ text, confidence });
  const [error, setError] = useState<string | null>(null);
  const [regenerating, startRegenerate] = useTransition();
  const running = ai?.status === "running";

  // Pick up the AI's text when the page refreshes.
  useEffect(() => setShown({ text, confidence }), [text, confidence]);

  // While the AI writes in the background, refresh to show its progress.
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => router.refresh(), 5000);
    return () => window.clearInterval(t);
  }, [running, router]);

  function regenerate() {
    setError(null);
    startRegenerate(async () => {
      const res = await regenerateSummary(auditId);
      if (res.ok) setShown(res.data);
      else setError(res.error);
    });
  }

  function retry() {
    setError(null);
    startRegenerate(async () => {
      const res = await retryAiExplanations(auditId);
      if (res.ok) router.refresh();
      else setError(res.error);
    });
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
        {canRegenerate && (
          <button
            type="button"
            onClick={regenerate}
            disabled={regenerating || running}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-white/25 px-3 text-[12.5px] font-semibold text-white hover:bg-white/10 disabled:opacity-70"
          >
            <RefreshCw className={cn("size-3.5", regenerating && "animate-spin")} />
            {regenerating ? "Regenerating…" : "Regenerate summary"}
          </button>
        )}
      </div>

      <p
        className={cn(
          "mt-4 flex-1 text-[14.5px] leading-[1.6] text-[#dbe3ef] transition-opacity",
          regenerating && "opacity-40"
        )}
        aria-busy={regenerating}
      >
        {shown.text}
      </p>

      {running && (
        <p className="mt-3 flex items-center gap-2 text-[12.5px] text-[#9fe3d8]" aria-live="polite">
          <RefreshCw className="size-3.5 animate-spin" />
          AI is writing explanations{ai.total ? ` (${ai.done.toLocaleString("en-US")} of ${ai.total.toLocaleString("en-US")} steps, summary included)` : ""}… the first one can take about a minute.
        </p>
      )}
      {ai?.status === "failed" && (
        <p className="mt-3 text-[12.5px] text-[#ffc9c9]">
          AI wording unavailable: {ai.error} Rule-based text is shown.{" "}
          {canRegenerate && (
            <button type="button" onClick={retry} className="font-semibold underline">
              Try again
            </button>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-[12.5px] text-[#ffc9c9]">
          {error}
        </p>
      )}

      <p className="text-nav-muted mt-4 text-[12px]">
        Generated from {auditId}
        {showSource ? ` · ${shown.confidence}` : ""} · Findings need human verification before any action.
      </p>
    </section>
  );
}
