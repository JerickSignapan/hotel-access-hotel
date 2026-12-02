"use client";

import { Check, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Panel } from "@/components/shared/panel";
import { excelSheets, type SheetKey } from "@/lib/report/excel";
import { pdfSections } from "@/lib/report/pdf";
import { cn } from "@/lib/utils";

function FileTile({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-lg text-[10.5px] font-bold tracking-wide",
        className
      )}
    >
      {label}
    </span>
  );
}

function CardHeader({ tile, title, subtitle }: { tile: ReactNode; title: string; subtitle: string }) {
  return (
    <div className="flex items-start gap-3">
      {tile}
      <div>
        <h2 className="text-ink text-[17px] leading-snug font-bold">{title}</h2>
        <p className="text-ink-soft text-[13.5px]">{subtitle}</p>
      </div>
    </div>
  );
}

function GenerateButton({
  busy,
  disabled,
  onClick,
  children,
}: {
  busy: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      onClick={onClick}
      disabled={busy || disabled}
      className="bg-teal hover:bg-teal-hover h-10 rounded-lg px-4 text-[14px] font-semibold"
    >
      {busy && <Loader2 className="animate-spin" />}
      {busy ? "Generating…" : children}
    </Button>
  );
}

function ErrorText({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-risk-high mt-2 text-[12.5px]">
      {message}
    </p>
  );
}

export function ExcelReportCard({
  selected,
  onToggle,
  busy,
  error,
  onGenerate,
}: {
  selected: Set<SheetKey>;
  onToggle: (key: SheetKey) => void;
  busy: boolean;
  error: string | null;
  onGenerate: () => void;
}) {
  return (
    <Panel className="flex flex-col p-5">
      <CardHeader
        tile={<FileTile label="XLSX" className="bg-[#e6f5ec] text-[#15803d]" />}
        title="Excel audit report"
        subtitle="One workbook with a worksheet per section"
      />
      <fieldset className="mt-4">
        <legend className="text-ink-soft text-[12.5px] font-semibold">Worksheets</legend>
        <ol className="mt-1.5">
          {excelSheets.map((s, i) => (
            <li key={s.key}>
              <label
                htmlFor={`sheet-${s.key}`}
                className="text-ink flex h-[30px] cursor-pointer items-center gap-3 text-[13.5px]"
              >
                <Checkbox
                  id={`sheet-${s.key}`}
                  checked={selected.has(s.key)}
                  onCheckedChange={() => onToggle(s.key)}
                  className="border-input data-[state=checked]:bg-teal data-[state=checked]:border-teal size-4 bg-white"
                />
                <span className="text-subtle w-4">{i + 1}.</span>
                {s.label}
              </label>
            </li>
          ))}
        </ol>
      </fieldset>
      <div className="mt-3">
        <GenerateButton busy={busy} disabled={selected.size === 0} onClick={onGenerate}>
          Generate Excel report
        </GenerateButton>
        <ErrorText message={selected.size === 0 ? "Select at least one worksheet." : error} />
      </div>
    </Panel>
  );
}

export function PdfReportCard({
  busy,
  error,
  onGenerate,
}: {
  busy: boolean;
  error: string | null;
  onGenerate: () => void;
}) {
  return (
    <Panel className="flex flex-col p-5">
      <CardHeader
        tile={<FileTile label="PDF" className="bg-risk-high-soft text-risk-high" />}
        title="PDF audit report"
        subtitle="Print-ready report for management and security"
      />
      <ul className="mt-4 grid gap-x-6 gap-y-[7px] sm:grid-cols-2">
        {pdfSections.map((s) => (
          <li key={s} className="text-ink-soft flex items-center gap-2.5 text-[13.5px]">
            <Check className="text-teal size-4 shrink-0" strokeWidth={2.25} />
            {s}
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <GenerateButton busy={busy} onClick={onGenerate}>
          Generate PDF report
        </GenerateButton>
        <ErrorText message={error} />
      </div>
    </Panel>
  );
}
