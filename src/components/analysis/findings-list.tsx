"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { SegmentedControl } from "@/components/shared/segmented-control";
import type { Anomaly, ReviewStatus, RiskLevel } from "@/lib/types";
import { setAnomalyStatus } from "@/server/actions";
import { FindingCard } from "./finding-card";

type Filter = "all" | RiskLevel;
const PAGE = 30;

export function FindingsList({
  initialFindings,
  canReview,
}: {
  initialFindings: Anomaly[];
  canReview: boolean;
}) {
  const [findings, setFindings] = useState(initialFindings);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const count = (r: RiskLevel) => findings.filter((f) => f.risk === r).length;
  const options: { value: Filter; label: string }[] = [
    { value: "all", label: `All (${findings.length})` },
    { value: "high", label: `High (${count("high")})` },
    { value: "medium", label: `Medium (${count("medium")})` },
    { value: "low", label: `Low (${count("low")})` },
  ];

  // A year of data gives thousands of findings: render them a batch at a time.
  const [shown, setShown] = useState(PAGE);
  const matching = filter === "all" ? findings : findings.filter((f) => f.risk === filter);
  const visible = matching.slice(0, shown);
  const remaining = matching.length - visible.length;

  function setStatus(id: string, status: ReviewStatus) {
    const previous = findings.find((f) => f.id === id)?.status;
    if (!previous || previous === status) return;
    setFindings((list) => list.map((f) => (f.id === id ? { ...f, status } : f)));
    setError(null);
    startTransition(async () => {
      const res = await setAnomalyStatus([id], status);
      if (!res.ok) {
        setFindings((list) => list.map((f) => (f.id === id ? { ...f, status: previous } : f)));
        setError(res.error);
      }
    });
  }

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-ink text-[17px] font-bold">Findings</h2>
        <SegmentedControl
          aria-label="Filter findings by risk"
          options={options}
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setShown(PAGE);
          }}
        />
      </div>
      {error && (
        <p role="alert" className="bg-risk-high-soft text-risk-high mt-3 rounded-lg px-3 py-2 text-[13px]">
          {error}
        </p>
      )}

      <div className="mt-3.5 space-y-3.5">
        {visible.map((f) => (
          <FindingCard
            key={f.id}
            finding={f}
            canReview={canReview}
            onMarkReviewed={() => setStatus(f.id, "reviewed")}
            onDismiss={() => setStatus(f.id, "false-positive")}
          />
        ))}
      </div>

      {remaining > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[13px]">
          <button
            type="button"
            onClick={() => setShown((n) => n + PAGE)}
            className="border-border text-ink hover:bg-surface-muted rounded-lg border bg-white px-4 py-2 font-semibold"
          >
            Show {Math.min(PAGE, remaining)} more
          </button>
          <span className="text-ink-soft">
            {visible.length.toLocaleString("en-US")} of {matching.length.toLocaleString("en-US")} shown ·{" "}
            <Link href="/anomalies" className="text-primary font-semibold hover:underline">
              Search and filter all findings in Anomaly Reports
            </Link>
          </span>
        </div>
      )}
    </section>
  );
}
