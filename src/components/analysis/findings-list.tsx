"use client";

import { useState, useTransition } from "react";

import { SegmentedControl } from "@/components/shared/segmented-control";
import type { Anomaly, ReviewStatus, RiskLevel } from "@/lib/types";
import { setAnomalyStatus } from "@/server/actions";
import { FindingCard } from "./finding-card";

type Filter = "all" | RiskLevel;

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

  const visible = filter === "all" ? findings : findings.filter((f) => f.risk === filter);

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
          onChange={setFilter}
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
    </section>
  );
}
