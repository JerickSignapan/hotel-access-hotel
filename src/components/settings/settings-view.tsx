"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { defaultSettings, validateSettings, type AppSettings } from "@/lib/settings";
import type { TrailEntry } from "@/lib/types";
import { saveSettings } from "@/server/actions";
import {
  AiSettingsCard,
  AuditRulesCard,
  CardRulesCard,
  HoldersCard,
  HotelConfigCard,
} from "./settings-cards";

type Notice = { tone: "ok" | "info" | "error"; text: string } | null;

export function SettingsView({
  initial,
  lastSaved,
}: {
  initial: AppSettings;
  lastSaved: TrailEntry | null;
}) {
  const [saved, setSaved] = useState<AppSettings>(initial);
  const [form, setForm] = useState<AppSettings>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, startTransition] = useTransition();

  const errors = useMemo(() => validateSettings(form), [form]);
  const hasErrors = Object.keys(errors).length > 0;
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  function patch(change: Partial<AppSettings>) {
    setForm((f) => ({ ...f, ...change }));
    setNotice(null);
  }

  function save() {
    if (hasErrors) {
      setShowErrors(true);
      setNotice({ tone: "error", text: "Fix the highlighted fields before saving." });
      return;
    }
    const snapshot = form;
    startTransition(async () => {
      const res = await saveSettings(snapshot);
      if (!res.ok) {
        setNotice({ tone: "error", text: res.error });
        return;
      }
      setSaved(snapshot);
      setShowErrors(false);
      setNotice({ tone: "ok", text: `Settings saved · ${res.data.savedAt}` });
    });
  }

  function reset() {
    setForm(defaultSettings);
    setShowErrors(false);
    setNotice({ tone: "info", text: "Defaults restored. Save to keep them." });
  }

  const visibleErrors = showErrors ? errors : {};
  const status =
    notice?.text ??
    (dirty
      ? "You have unsaved changes."
      : lastSaved
        ? `Last saved: ${lastSaved.text} · ${lastSaved.at}`
        : "Showing default settings.");

  return (
    <div className="space-y-[18px]">
      <div className="grid gap-[18px] xl:grid-cols-2">
        <HotelConfigCard value={form} onChange={patch} errors={visibleErrors} />
        <AuditRulesCard value={form} onChange={patch} errors={visibleErrors} />
        <CardRulesCard value={form} onChange={patch} />
        <HoldersCard value={form} onChange={patch} />
        <AiSettingsCard value={form} onChange={patch} />
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <p
          aria-live="polite"
          className={
            notice?.tone === "error"
              ? "text-risk-high mr-auto text-[13px] font-medium"
              : notice?.tone === "ok"
                ? "text-ok mr-auto text-[13px] font-medium"
                : "text-subtle mr-auto text-[13px]"
          }
        >
          {status}
        </p>
        <Button
          variant="outline"
          onClick={reset}
          disabled={pending}
          className="border-input text-ink h-10 rounded-lg px-4 text-[14px] font-semibold shadow-none"
        >
          Reset to defaults
        </Button>
        <Button
          onClick={save}
          disabled={pending}
          className="bg-teal hover:bg-teal-hover h-10 rounded-lg px-4 text-[14px] font-semibold"
        >
          {pending && <Loader2 className="animate-spin" />}
          {pending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
