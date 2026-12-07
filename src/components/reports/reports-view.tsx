"use client";

import { useMemo, useState } from "react";

import { downloadBlob } from "@/lib/download";
import { nowLocal } from "@/lib/format";
import { buildExcelReport, excelSheets, type SheetKey } from "@/lib/report/excel";
import { buildPdfReport } from "@/lib/report/pdf";
import {
  buildReportModel,
  scopeSlug,
  type ExportScope,
  type ReportSource,
} from "@/lib/report/report-model";
import { recordExport } from "@/server/actions";
import { dateOptions } from "@/lib/date-filter";
import { loadReportLogs } from "@/server/report-actions";
import { ExportScopeCard } from "./export-scope-card";
import { RecentExportsCard, type ExportRecord } from "./recent-exports-card";
import { ExcelReportCard, PdfReportCard } from "./report-cards";

type Kind = "xlsx" | "pdf";

export function ReportsView({
  source,
  initialExports,
  userShortName,
  canExport,
}: {
  source: ReportSource;
  initialExports: ExportRecord[];
  userShortName: string;
  canExport: boolean;
}) {
  const [sheets, setSheets] = useState<Set<SheetKey>>(new Set(excelSheets.map((s) => s.key)));
  const [scope, setScope] = useState<ExportScope>({ kind: "all" });
  const [busy, setBusy] = useState<Kind | null>(null);
  const noAccess = canExport ? null : "Only investigators and administrators can export reports.";
  const [errors, setErrors] = useState<Record<Kind, string | null>>({ xlsx: noAccess, pdf: noAccess });
  const [exports, setExports] = useState(initialExports);

  const anomalyRooms = useMemo(
    () => [...new Set(source.anomalies.map((a) => a.room))].sort((a, b) => Number(a) - Number(b)),
    [source.anomalies]
  );
  // Days (or months, for long periods) that have findings — for "Export by date".
  const findingDates = useMemo(
    () =>
      dateOptions(source.anomalies.map((a) => a.accessAtIso).filter((t): t is string => Boolean(t))).filter(
        (d) => d.value !== "all"
      ),
    [source.anomalies]
  );
  const preview = useMemo(
    () => buildReportModel(source, scope, { generatedAt: "", generatedBy: "" }),
    [source, scope]
  );

  function toggleSheet(key: SheetKey) {
    setSheets((s) => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function generate(kind: Kind) {
    if (!canExport) return;
    setBusy(kind);
    setErrors((e) => ({ ...e, [kind]: null }));
    try {
      const generatedAt = nowLocal();
      // Door events are fetched now, scoped on the server, instead of with the page.
      const scopedRooms = [...new Set(preview.anomalies.map((a) => a.room))];
      const logs = await loadReportLogs(scope, scopedRooms);
      if (!logs.ok) {
        setErrors((e) => ({ ...e, [kind]: logs.error }));
        return;
      }
      const model = buildReportModel({ ...source, logs: logs.data }, scope, { generatedAt, generatedBy: userShortName });
      const ordered = excelSheets.map((s) => s.key).filter((k) => sheets.has(k));
      const blob = kind === "xlsx" ? await buildExcelReport(model, ordered) : await buildPdfReport(model);
      const slug = scopeSlug(scope);
      const filename = `Audit_${source.auditId}${slug ? `_${slug}` : ""}.${kind}`;
      // Log the export first; only hand over the file if the server accepted it.
      const logged = await recordExport(filename, model.scope);
      if (!logged.ok) {
        setErrors((e) => ({ ...e, [kind]: logged.error }));
        return;
      }
      downloadBlob(filename, blob);
      setExports((list) => [
        {
          id: `${kind}-${Date.now()}`,
          filename,
          at: logged.data.at,
          by: logged.data.by,
          scope: model.scope,
          blob,
        },
        ...list,
      ]);
    } catch (err) {
      console.error(err);
      setErrors((e) => ({ ...e, [kind]: "Could not generate the report. Please try again." }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-4.5 xl:grid-cols-2">
      <ExcelReportCard
        selected={sheets}
        onToggle={toggleSheet}
        busy={busy === "xlsx"}
        error={errors.xlsx}
        onGenerate={() => generate("xlsx")}
      />
      <PdfReportCard busy={busy === "pdf"} error={errors.pdf} onGenerate={() => generate("pdf")} />
      <ExportScopeCard
        scope={scope}
        onChange={setScope}
        rooms={anomalyRooms}
        dates={findingDates}
        matchCount={preview.anomalies.length}
      />
      <RecentExportsCard
        exports={exports}
        onDownload={(r) => r.blob && downloadBlob(r.filename, r.blob)}
      />
    </div>
  );
}
