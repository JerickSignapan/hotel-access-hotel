"use client";

import { useState, useTransition } from "react";

import { accessLogsToCsv } from "@/lib/access-log-query";
import { anomaliesToCsv } from "@/lib/anomaly-query";
import { downloadCsv } from "@/lib/download";
import type { Investigation } from "@/lib/investigation";
import type {
  Anomaly,
  InvestigationNote,
  Investigator,
  Reservation,
  ReviewStatus,
  TrailEntry,
} from "@/lib/types";
import { addNote, assignInvestigator, setAnomalyStatus } from "@/server/actions";
import { AccessTimeline } from "./access-timeline";
import { AiExplanationCard } from "./ai-explanation-card";
import { EvidenceTable } from "./evidence-table";
import { FindingHeader } from "./finding-header";
import { NotesReviewPanel } from "./notes-review-panel";
import { ReservationCard } from "./reservation-card";

export function InvestigationView({
  anomaly,
  reservation,
  investigation,
  recommendations,
  initialNotes,
  investigators,
  initialLastChange,
  canReview,
  canWriteNotes,
  detectedAt,
  graceMinutes,
}: {
  anomaly: Anomaly;
  reservation: Reservation | undefined;
  investigation: Investigation;
  recommendations: string[];
  initialNotes: InvestigationNote[];
  investigators: Investigator[];
  initialLastChange: TrailEntry | null;
  canReview: boolean;
  canWriteNotes: boolean;
  detectedAt: string;
  graceMinutes: number;
}) {
  const [status, setStatus] = useState<ReviewStatus>(anomaly.status);
  const [investigatorId, setInvestigatorId] = useState(anomaly.investigatorId ?? "");
  const [notes, setNotes] = useState(initialNotes);
  const [lastChange, setLastChange] = useState<TrailEntry | null>(initialLastChange);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function changeStatus(next: ReviewStatus) {
    if (next === status) return;
    const previous = status;
    setStatus(next);
    setError(null);
    startTransition(async () => {
      const res = await setAnomalyStatus([anomaly.id], next);
      if (res.ok) setLastChange(res.data);
      else {
        setStatus(previous);
        setError(res.error);
      }
    });
  }

  function changeInvestigator(id: string) {
    const previous = investigatorId;
    setInvestigatorId(id);
    setError(null);
    startTransition(async () => {
      const res = await assignInvestigator([anomaly.id], id || null);
      if (res.ok) setLastChange(res.data);
      else {
        setInvestigatorId(previous);
        setError(res.error);
      }
    });
  }

  async function submitNote(text: string) {
    setError(null);
    const res = await addNote(anomaly.id, text);
    if (res.ok) {
      setNotes((n) => [...n, res.data]);
      return true;
    }
    setError(res.error);
    return false;
  }

  function exportFinding() {
    const name = investigators.find((i) => i.id === investigatorId)?.name;
    const finding = anomaliesToCsv([{ ...anomaly, status, investigator: name }]);
    const evidence = accessLogsToCsv(investigation.evidence);
    downloadCsv(`${anomaly.id}.csv`, `${finding}\r\n\r\n${evidence}`);
  }

  return (
    <div className="space-y-4.5">
      <FindingHeader
        anomaly={anomaly}
        status={status}
        detectedAt={detectedAt}
        onExport={exportFinding}
      />

      <div className="grid gap-4.5 xl:grid-cols-2">
        <ReservationCard
          anomaly={anomaly}
          reservation={reservation}
          timeDifference={investigation.timeDifference}
          graceMinutes={graceMinutes}
        />
        <AiExplanationCard
          explanation={anomaly.explanation}
          recommendations={recommendations}
          aiWritten={anomaly.aiExplained ?? true}
        />
      </div>

      <AccessTimeline investigation={investigation} />
      <EvidenceTable room={anomaly.room} rows={investigation.evidence} />

      <NotesReviewPanel
        notes={notes}
        onAddNote={submitNote}
        canWriteNotes={canWriteNotes}
        investigators={investigators}
        investigatorId={investigatorId}
        onInvestigatorChange={changeInvestigator}
        status={status}
        onStatusChange={changeStatus}
        canReview={canReview}
        pending={pending}
        error={error}
        lastChange={lastChange}
      />
    </div>
  );
}
