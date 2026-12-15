"use client";

import { X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { CardTypeBadge } from "@/components/shared/badges";
import { Panel } from "@/components/shared/panel";
import { SegmentedControl } from "@/components/shared/segmented-control";
import {
  aiExplainRiskLabels,
  cardRuleLabels,
  normaliseHolder,
  timezones,
  type AiExplainRisk,
  type AppSettings,
  type CardRule,
  type Sensitivity,
  type SettingsErrors,
} from "@/lib/settings";
import type { CardType } from "@/lib/types";
import { cn } from "@/lib/utils";

type Patch = (change: Partial<AppSettings>) => void;

const inputClass =
  "border-input text-ink placeholder:text-subtle focus-visible:border-ring focus-visible:ring-ring/40 h-10.5 w-full rounded-lg border bg-white px-3 text-[14px] outline-none focus-visible:ring-[3px] aria-invalid:border-risk-high";

function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-ink text-[17px] font-bold">{children}</h2>;
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-ink-soft text-[12.5px] font-semibold">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-risk-high text-[12px]">
          {error}
        </p>
      )}
    </div>
  );
}

const errorProps = (id: string, error?: string) =>
  error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};

/* ---------- Hotel configuration ---------- */

export function HotelConfigCard({
  value,
  onChange,
  errors,
}: {
  value: AppSettings;
  onChange: Patch;
  errors: SettingsErrors;
}) {
  return (
    <Panel className="p-5">
      <CardTitle>Hotel configuration</CardTitle>
      <div className="mt-4 space-y-3.5">
        <Field id="hotelName" label="Hotel name" error={errors.hotelName}>
          <input
            id="hotelName"
            className={inputClass}
            value={value.hotelName}
            onChange={(e) => onChange({ hotelName: e.target.value })}
            {...errorProps("hotelName", errors.hotelName)}
          />
        </Field>
        <Field id="property" label="Property" error={errors.property}>
          <input
            id="property"
            className={inputClass}
            value={value.property}
            onChange={(e) => onChange({ property: e.target.value })}
            {...errorProps("property", errors.property)}
          />
        </Field>
        <Field id="timezone" label="Timezone">
          <NativeSelect
            id="timezone"
            className="h-10.5 text-[14px]"
            value={value.timezone}
            onChange={(e) => onChange({ timezone: e.target.value })}
          >
            {timezones.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="retentionDays" label="Keep audit data for (days, 0 = forever)" error={errors.retentionDays}>
          <NumberInput
            id="retentionDays"
            min={0}
            max={3650}
            value={value.retentionDays}
            onChange={(v) => onChange({ retentionDays: v })}
            error={errors.retentionDays}
          />
        </Field>
      </div>
      <p className="text-subtle mt-3 text-[12.5px] leading-normal">
        Audits contain guest names and room access times. Older audits are deleted automatically
        (Data Privacy Act: keep personal data only as long as needed).
      </p>
    </Panel>
  );
}

/* ---------- Audit rules ---------- */

function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  error,
}: {
  id: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  error?: string;
}) {
  return (
    <input
      id={id}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      className={inputClass}
      value={Number.isNaN(value) ? "" : value}
      onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))}
      {...errorProps(id, error)}
    />
  );
}

export function AuditRulesCard({
  value,
  onChange,
  errors,
}: {
  value: AppSettings;
  onChange: Patch;
  errors: SettingsErrors;
}) {
  return (
    <Panel className="p-5">
      <CardTitle>Audit rules</CardTitle>
      <div className="mt-4 grid gap-x-3 gap-y-3.5 sm:grid-cols-2">
        <Field id="standardCheckIn" label="Standard check-in time" error={errors.standardCheckIn}>
          <input
            id="standardCheckIn"
            type="time"
            className={inputClass}
            value={value.standardCheckIn}
            onChange={(e) => onChange({ standardCheckIn: e.target.value })}
            {...errorProps("standardCheckIn", errors.standardCheckIn)}
          />
        </Field>
        <Field id="standardCheckout" label="Standard checkout time" error={errors.standardCheckout}>
          <input
            id="standardCheckout"
            type="time"
            className={inputClass}
            value={value.standardCheckout}
            onChange={(e) => onChange({ standardCheckout: e.target.value })}
            {...errorProps("standardCheckout", errors.standardCheckout)}
          />
        </Field>
        <Field id="graceMinutes" label="Post-checkout grace (min)" error={errors.graceMinutes}>
          <NumberInput
            id="graceMinutes"
            min={0}
            max={240}
            value={value.graceMinutes}
            onChange={(v) => onChange({ graceMinutes: v })}
            error={errors.graceMinutes}
          />
        </Field>
        <Field id="postCheckoutHighHours" label="Post-checkout high risk after (hours)" error={errors.postCheckoutHighHours}>
          <NumberInput
            id="postCheckoutHighHours"
            min={0}
            max={24}
            value={value.postCheckoutHighHours}
            onChange={(v) => onChange({ postCheckoutHighHours: v })}
            error={errors.postCheckoutHighHours}
          />
        </Field>
        <Field id="earlyArrivalHours" label="Early arrival allowance (hours before check-in day)" error={errors.earlyArrivalHours}>
          <NumberInput
            id="earlyArrivalHours"
            min={0}
            max={24}
            value={value.earlyArrivalHours}
            onChange={(v) => onChange({ earlyArrivalHours: v })}
            error={errors.earlyArrivalHours}
          />
        </Field>
        <Field id="unusualFrom" label="Unusual hours from" error={errors.unusualFrom}>
          <input
            id="unusualFrom"
            type="time"
            step={3600}
            className={inputClass}
            value={value.unusualFrom}
            onChange={(e) => onChange({ unusualFrom: e.target.value })}
            {...errorProps("unusualFrom", errors.unusualFrom)}
          />
        </Field>
        <Field id="unusualTo" label="Unusual hours to" error={errors.unusualTo}>
          <input
            id="unusualTo"
            type="time"
            step={3600}
            className={inputClass}
            value={value.unusualTo}
            onChange={(e) => onChange({ unusualTo: e.target.value })}
            {...errorProps("unusualTo", errors.unusualTo)}
          />
        </Field>
        <Field id="repeatThreshold" label="Repeated access threshold (openings)" error={errors.repeatThreshold}>
          <NumberInput
            id="repeatThreshold"
            min={2}
            max={100}
            value={value.repeatThreshold}
            onChange={(v) => onChange({ repeatThreshold: v })}
            error={errors.repeatThreshold}
          />
        </Field>
        <Field id="repeatWindowMinutes" label="Repeated access window (min)" error={errors.repeatWindowMinutes}>
          <NumberInput
            id="repeatWindowMinutes"
            min={1}
            max={240}
            value={value.repeatWindowMinutes}
            onChange={(v) => onChange({ repeatWindowMinutes: v })}
            error={errors.repeatWindowMinutes}
          />
        </Field>
      </div>
      <p className="text-ink-soft mt-4 text-[12.5px] font-semibold">Risk sensitivity</p>
      <SegmentedControl
        aria-label="Risk sensitivity"
        className="mt-1.5"
        options={[
          { value: "low", label: "Low" },
          { value: "balanced", label: "Balanced" },
          { value: "high", label: "High" },
        ]}
        value={value.riskSensitivity}
        onChange={(v: Sensitivity) => onChange({ riskSensitivity: v })}
      />
    </Panel>
  );
}

/* ---------- Card type classification ---------- */

const CARD_TYPES: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];

export function CardRulesCard({ value, onChange }: { value: AppSettings; onChange: Patch }) {
  return (
    <Panel className="p-5">
      <CardTitle>Card type classification</CardTitle>
      <ul className="mt-3">
        {CARD_TYPES.map((type) => {
          const id = `rule-${type}`;
          return (
            <li
              key={type}
              className="border-hairline grid grid-cols-[96px_1fr] items-end gap-3 border-b py-3 sm:grid-cols-[112px_1fr]"
            >
              <CardTypeBadge type={type} className="mb-2 h-6 w-full rounded-md text-[12px]" />
              <Field id={id} label="Audit rule">
                <NativeSelect
                  id={id}
                  className="h-9.5 text-[13.5px]"
                  value={value.cardRules[type]}
                  onChange={(e) =>
                    onChange({
                      cardRules: { ...value.cardRules, [type]: e.target.value as CardRule },
                    })
                  }
                >
                  {Object.entries(cardRuleLabels).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/* ---------- Staff / authorised holders ---------- */

export function HoldersCard({ value, onChange }: { value: AppSettings; onChange: Patch }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const name = normaliseHolder(draft);
    if (!name) return setError("Enter a holder name.");
    if (value.authorisedHolders.includes(name)) return setError(`${name} is already on the list.`);
    onChange({ authorisedHolders: [...value.authorisedHolders, name] });
    setDraft("");
    setError(null);
  }

  return (
    <Panel className="p-5">
      <CardTitle>Staff / authorised holders</CardTitle>
      <p className="text-ink-soft mt-2 text-[13.5px]">
        Access by these holders is logged but not treated as suspicious by default.
      </p>
      <ul className="mt-3.5 flex flex-wrap gap-2">
        {value.authorisedHolders.map((h) => (
          <li
            key={h}
            className="bg-secondary text-ink flex h-8 items-center gap-1.5 rounded-full pr-1.5 pl-3 text-[12.5px] font-bold tracking-wide"
          >
            {h}
            <button
              type="button"
              aria-label={`Remove ${h}`}
              onClick={() =>
                onChange({ authorisedHolders: value.authorisedHolders.filter((x) => x !== h) })
              }
              className="text-ink-soft hover:text-ink flex size-5 items-center justify-center rounded-full hover:bg-white/70"
            >
              <X className="size-3" strokeWidth={2.5} />
            </button>
          </li>
        ))}
        {value.authorisedHolders.length === 0 && (
          <li className="text-subtle text-[13px]">No authorised holders — all staff access will be reviewed.</li>
        )}
      </ul>

      <form onSubmit={add} className="mt-4">
        <label htmlFor="newHolder" className="text-ink-soft text-[12.5px] font-semibold">
          New holder name
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="newHolder"
            className={cn(inputClass, "flex-1")}
            placeholder="e.g. SECURITY"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            {...errorProps("newHolder", error ?? undefined)}
          />
          <Button
            type="submit"
            className="bg-teal hover:bg-teal-hover h-10 self-center rounded-lg px-4 text-[14px] font-semibold"
          >
            Add holder
          </Button>
        </div>
        {error && (
          <p id="newHolder-error" className="text-risk-high mt-1.5 text-[12px]">
            {error}
          </p>
        )}
      </form>
    </Panel>
  );
}

/* ---------- AI settings ---------- */

const aiToggles: { key: keyof Omit<AppSettings["ai"], "sensitivity" | "explainRisk" | "explanations">; title: string; description: string }[] = [
  { key: "executiveSummary", title: "Executive summary generation", description: "AI-written summary after each analysis" },
  { key: "showConfidence", title: "Show wording source", description: "Say whether text came from the rules or the AI model" },
];

export function AiSettingsCard({ value, onChange }: { value: AppSettings; onChange: Patch }) {
  return (
    <Panel className="p-5">
      <CardTitle>AI settings</CardTitle>
      <ul className="mt-2">
        <li className="border-hairline flex flex-wrap items-center gap-x-4 gap-y-2 border-b py-2.5">
          <div className="min-w-0 flex-1">
            <label htmlFor="ai-explainRisk" className="text-ink text-[14px] font-semibold">
              AI explanations
            </label>
            <p className="text-subtle text-[12.5px]">
              Which findings the local Ollama model rewrites. Fewer = lighter on this PC; the rest keep the
              rule-based explanation, with the same exact numbers.
            </p>
          </div>
          <NativeSelect
            id="ai-explainRisk"
            className="h-9.5 w-full text-[13.5px] sm:w-64"
            value={value.ai.explanations ? (value.ai.explainRisk ?? "high") : "off"}
            onChange={(e) =>
              onChange({
                ai:
                  e.target.value === "off"
                    ? { ...value.ai, explanations: false }
                    : { ...value.ai, explanations: true, explainRisk: e.target.value as AiExplainRisk },
              })
            }
          >
            <option value="off">Off: rule-based only (no AI load)</option>
            {Object.entries(aiExplainRiskLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </NativeSelect>
        </li>
        {aiToggles.map((t) => {
          const id = `ai-${t.key}`;
          return (
            <li key={t.key} className="border-hairline flex items-center gap-4 border-b py-2.5">
              <div className="min-w-0 flex-1">
                <p id={id} className="text-ink text-[14px] font-semibold">
                  {t.title}
                </p>
                <p className="text-subtle text-[12.5px]">{t.description}</p>
              </div>
              <Switch
                aria-labelledby={id}
                checked={value.ai[t.key]}
                onCheckedChange={(checked) => onChange({ ai: { ...value.ai, [t.key]: checked } })}
              />
            </li>
          );
        })}
      </ul>
      <p className="text-subtle mt-3 text-[12.5px] leading-normal">
        The AI only words the findings — what gets flagged is set by Audit rules (including risk
        sensitivity). AI text with numbers that don’t match the data is replaced by the rule-based text.
      </p>
    </Panel>
  );
}
