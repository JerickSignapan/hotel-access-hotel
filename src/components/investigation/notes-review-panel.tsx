"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Panel } from "@/components/shared/panel";
import { reviewStatusLabels } from "@/lib/anomaly-query";
import type { InvestigationNote, Investigator, ReviewStatus, TrailEntry } from "@/lib/types";

export function NotesReviewPanel({
  notes,
  onAddNote,
  canWriteNotes,
  investigators,
  investigatorId,
  onInvestigatorChange,
  status,
  onStatusChange,
  canReview,
  pending,
  error,
  lastChange,
}: {
  notes: InvestigationNote[];
  /** Resolves true when the note was saved. */
  onAddNote: (text: string) => Promise<boolean>;
  canWriteNotes: boolean;
  investigators: Investigator[];
  investigatorId: string;
  onInvestigatorChange: (id: string) => void;
  status: ReviewStatus;
  onStatusChange: (status: ReviewStatus) => void;
  canReview: boolean;
  pending: boolean;
  error: string | null;
  lastChange: TrailEntry | null;
}) {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) {
      document.getElementById("note")?.focus();
      return;
    }
    setSaving(true);
    const ok = await onAddNote(text);
    setSaving(false);
    if (ok) setDraft("");
  }

  // Keep a removed/inactive assignee visible instead of silently showing "Unassigned".
  const assigneeMissing = investigatorId && !investigators.some((i) => i.id === investigatorId);

  return (
    <Panel className="grid gap-8 p-5 lg:grid-cols-2 lg:gap-5">
      {/* Notes */}
      <section>
        <h2 className="text-ink text-[16px] font-bold">Investigation notes</h2>
        {notes.length ? (
          <ul className="mt-3 space-y-2.5">
            {notes.map((n) => (
              <li key={n.id} className="bg-surface-muted rounded-lg px-3 py-2.5">
                <p className="text-[12.5px]">
                  <span className="text-ink font-bold">{n.author}</span>
                  <span className="text-subtle"> · {n.at}</span>
                </p>
                <p className="text-ink mt-1 text-[13.5px] leading-[1.45] whitespace-pre-line">{n.text}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-subtle mt-3 text-[13.5px]">No notes yet.</p>
        )}

        {canWriteNotes && (
          <form onSubmit={submit} className="mt-4">
            <label htmlFor="note" className="text-ink-soft text-[12.5px] font-semibold">
              Add a note
            </label>
            <textarea
              id="note"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="What did you verify? Who did you speak to?"
              rows={3}
              maxLength={2000}
              className="border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 mt-1.5 block min-h-[70px] w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-[13.5px] outline-none focus-visible:ring-[3px]"
            />
            <Button
              type="submit"
              disabled={saving}
              className="bg-teal hover:bg-teal-hover mt-3 h-[38px] rounded-lg px-3.5 text-[13.5px] font-semibold"
            >
              {saving && <Loader2 className="animate-spin" />}
              {saving ? "Saving…" : "Add note"}
            </Button>
          </form>
        )}
      </section>

      {/* Review */}
      <section>
        <h2 className="text-ink text-[16px] font-bold">Review</h2>
        <label htmlFor="investigator" className="text-ink-soft mt-3 block text-[12.5px] font-semibold">
          Investigator
        </label>
        <NativeSelect
          id="investigator"
          wrapperClassName="mt-1.5"
          className="h-10 text-[14px] disabled:cursor-not-allowed disabled:opacity-70"
          value={investigatorId}
          disabled={!canReview || pending}
          onChange={(e) => onInvestigatorChange(e.target.value)}
        >
          <option value="">Unassigned</option>
          {assigneeMissing && <option value={investigatorId}>(former user)</option>}
          {investigators.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </NativeSelect>

        <label htmlFor="review-status" className="text-ink-soft mt-4 block text-[12.5px] font-semibold">
          Review status
        </label>
        <NativeSelect
          id="review-status"
          wrapperClassName="mt-1.5"
          className="h-10 text-[14px] disabled:cursor-not-allowed disabled:opacity-70"
          value={status}
          disabled={!canReview || pending}
          onChange={(e) => onStatusChange(e.target.value as ReviewStatus)}
        >
          {Object.entries(reviewStatusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>

        {canReview && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              onClick={() => onStatusChange("resolved")}
              disabled={pending}
              className="bg-ok h-10 rounded-lg px-3.5 text-[13.5px] font-semibold text-white hover:bg-[#126c33]"
            >
              <Check className="size-4" strokeWidth={2.5} />
              Mark as resolved
            </Button>
            <Button
              variant="outline"
              onClick={() => onStatusChange("false-positive")}
              disabled={pending}
              className="border-input text-ink h-10 rounded-lg px-3.5 text-[13.5px] font-semibold shadow-none"
            >
              Mark as false positive
            </Button>
          </div>
        )}
        <p className="text-subtle mt-3 text-[12.5px]">
          {canReview
            ? "Status changes are recorded in the audit trail with your name and time."
            : "You can view this finding. Only investigators and administrators can change it."}
        </p>
        {error && (
          <p role="alert" className="text-risk-high mt-1.5 text-[12.5px] font-medium">
            {error}
          </p>
        )}
        {!error && lastChange && (
          <p className="text-teal mt-1.5 text-[12.5px] font-medium" aria-live="polite">
            {pending ? "Saving…" : `${lastChange.text} · ${lastChange.at}`}
          </p>
        )}
      </section>
    </Panel>
  );
}
