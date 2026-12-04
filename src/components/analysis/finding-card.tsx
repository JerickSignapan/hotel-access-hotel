"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CardTypeBadge, RiskBadge, StatusBadge } from "@/components/shared/badges";
import { anomaliesToCsv } from "@/lib/anomaly-query";
import { downloadCsv } from "@/lib/download";
import type { Anomaly } from "@/lib/types";

const outlineBtn =
  "border-input text-ink h-8 rounded-lg px-3 text-[12.5px] font-semibold shadow-none";

export function FindingCard({
  finding,
  canReview,
  onMarkReviewed,
  onDismiss,
}: {
  finding: Anomaly;
  canReview: boolean;
  onMarkReviewed: () => void;
  onDismiss: () => void;
}) {
  const f = finding;

  return (
    <article className="border-hairline rounded-xl border bg-white p-4 sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <RiskBadge risk={f.risk} suffix="risk" className="h-6 text-[12.5px]" />
        <h3 className="text-ink order-last min-w-0 basis-full text-[15.5px] font-bold sm:order-none sm:basis-0 sm:flex-1">
          {f.category} · Room {f.room}
        </h3>
        <div className="ml-auto flex items-center gap-2.5">
          <span className="text-subtle text-[12.5px]">{f.id}</span>
          <StatusBadge status={f.status} />
        </div>
      </header>

      <dl className="mt-3.5 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-3 lg:grid-cols-6">
        <Meta label="Guest">{f.guest ?? "—"}</Meta>
        <Meta label="Card type">
          <CardTypeBadge type={f.cardType} />
        </Meta>
        <Meta label="Holder">{f.holder}</Meta>
        <Meta label="Access date/time">{f.accessAt}</Meta>
        <Meta label="Reservation status">{f.reservationStatus}</Meta>
        <Meta label="Related checkout">{f.relatedCheckout ?? "—"}</Meta>
        <Meta label="Related events">{f.evidenceCount}</Meta>
      </dl>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div className="rounded-lg bg-[#eef6f4] px-4 py-3">
          <p className="text-ink text-[12.5px] font-bold">
            {f.aiExplained === false ? "Rule-based explanation" : "AI explanation"}
          </p>
          <p className="text-ink-soft mt-1 text-[13px] leading-[1.55]">{f.explanation}</p>
        </div>
        <div className="bg-surface-muted rounded-lg px-4 py-3">
          <p className="text-ink text-[12.5px] font-bold">Recommended action</p>
          <p className="text-ink-soft mt-1 text-[13px] leading-[1.55]">{f.recommendation}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          asChild
          className="bg-teal hover:bg-teal-hover h-8 rounded-lg px-3 text-[12.5px] font-semibold"
        >
          <Link href={`/anomalies/${f.id}`}>View evidence</Link>
        </Button>
        {canReview && (
          <>
            <Button variant="outline" className={outlineBtn} onClick={onMarkReviewed}>
              Mark reviewed
            </Button>
            <Button variant="outline" className={outlineBtn} onClick={onDismiss}>
              Dismiss finding
            </Button>
          </>
        )}
        <Button
          variant="outline"
          className={outlineBtn}
          onClick={() => downloadCsv(`${f.id}.csv`, anomaliesToCsv([f]))}
        >
          Export
        </Button>
      </div>
    </article>
  );
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-subtle text-[10.5px] font-semibold tracking-wider uppercase">
        {label}
      </dt>
      <dd className="text-ink mt-1 text-[13.5px] font-semibold">{children}</dd>
    </div>
  );
}
