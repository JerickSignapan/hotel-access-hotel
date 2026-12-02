import type { Worksheet } from "exceljs";

import { reviewStatusLabels } from "@/lib/anomaly-query";
import { formatLongDateTime } from "@/lib/format";
import type { ReportModel } from "./report-model";

export type SheetKey = "summary" | "findings" | "logs" | "matching" | "rooms" | "notes";

export const excelSheets: { key: SheetKey; label: string }[] = [
  { key: "summary", label: "Executive Summary" },
  { key: "findings", label: "Anomaly Findings" },
  { key: "logs", label: "Door Access Logs" },
  { key: "matching", label: "Reservation Matching" },
  { key: "rooms", label: "Room Summary" },
  { key: "notes", label: "Investigation Notes" },
];

const TEAL = "FF0F766E";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type Column<T> = { header: string; width: number; value: (row: T) => string | number };

function addTable<T>(ws: Worksheet, columns: Column<T>[], rows: T[]) {
  ws.columns = columns.map((c) => ({ header: c.header, width: c.width }));
  rows.forEach((r) => ws.addRow(columns.map((c) => c.value(r))));

  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: TEAL } };
  header.alignment = { vertical: "middle" };
  header.height = 20;
  ws.views = [{ state: "frozen", ySplit: 1 }];
  if (rows.length) {
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: columns.length } };
  }
  ws.eachRow((row, i) => {
    if (i > 1) row.alignment = { vertical: "top", wrapText: true };
  });
}

/** Build the workbook in the browser; exceljs is loaded on demand. */
export async function buildExcelReport(model: ReportModel, sheets: SheetKey[]): Promise<Blob> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = model.generatedBy;
  wb.created = new Date();

  for (const key of sheets) {
    const title = excelSheets.find((s) => s.key === key)!.label;
    const ws = wb.addWorksheet(title);

    switch (key) {
      case "summary": {
        ws.columns = [{ width: 28 }, { width: 90 }];
        const rows: [string, string | number][] = [
          ["Hotel Access Audit Report", ""],
          ["Hotel", model.hotelName],
          ["Property", model.property],
          ["Audit ID", model.auditId],
          ["Report period", model.period],
          ["Audit run", formatLongDateTime(model.auditRunAt)],
          ["Export scope", model.scope],
          ["Generated", `${formatLongDateTime(model.generatedAt)} by ${model.generatedBy}`],
          ["", ""],
          ...model.stats.map((s) => [s.label, s.value] as [string, string]),
          ["", ""],
          ["AI executive summary", model.summary],
          ["Confidence", model.confidence],
          ["Note", "Findings need human verification before any action."],
        ];
        rows.forEach((r) => ws.addRow(r));
        ws.getRow(1).font = { bold: true, size: 14, color: { argb: TEAL } };
        ws.getColumn(1).font = { bold: true };
        ws.getRow(1).getCell(1).font = { bold: true, size: 14, color: { argb: TEAL } };
        ws.eachRow((row) => (row.alignment = { vertical: "top", wrapText: true }));
        break;
      }
      case "findings":
        addTable(ws, [
          { header: "Anomaly ID", width: 14, value: (a) => a.id },
          { header: "Risk", width: 9, value: (a) => a.risk.toUpperCase() },
          { header: "Category", width: 26, value: (a) => a.category },
          { header: "Room", width: 8, value: (a) => a.room },
          { header: "Floor", width: 7, value: (a) => a.floor },
          { header: "Guest", width: 18, value: (a) => a.guest ?? "" },
          { header: "Card type", width: 12, value: (a) => a.cardType },
          { header: "Holder", width: 24, value: (a) => a.holder },
          { header: "Access date/time", width: 18, value: (a) => a.accessAt },
          { header: "Reservation status", width: 22, value: (a) => a.reservationStatus },
          { header: "Related checkout", width: 22, value: (a) => a.relatedCheckout ?? "" },
          { header: "Evidence", width: 9, value: (a) => a.evidenceCount },
          { header: "Review status", width: 14, value: (a) => reviewStatusLabels[a.status] },
          { header: "AI explanation", width: 70, value: (a) => a.explanation },
          { header: "Recommended action", width: 50, value: (a) => a.recommendation },
        ], model.anomalies);
        break;
      case "logs":
        addTable(ws, [
          { header: "Community", width: 15, value: (l) => l.community },
          { header: "Building", width: 10, value: (l) => l.building },
          { header: "Floor", width: 7, value: (l) => l.floor },
          { header: "Room", width: 8, value: (l) => l.room },
          { header: "Holder", width: 24, value: (l) => l.holder },
          { header: "Issuer", width: 22, value: (l) => l.issuer },
          { header: "Card type", width: 12, value: (l) => l.cardType },
          { header: "Open way", width: 11, value: (l) => l.openWay },
          { header: "Record type", width: 11, value: (l) => l.recordType },
          { header: "Open time", width: 22, value: (l) => formatLongDateTime(l.openTime) },
          { header: "Audit", width: 14, value: (l) => (l.audit === "staff-normal" ? "Staff · normal" : l.audit === "flagged" ? "Flagged" : "Normal") },
          { header: "Anomaly ID", width: 14, value: (l) => l.anomalyId ?? "" },
        ], model.logs);
        break;
      case "matching":
        addTable(ws, [
          { header: "Reservation no.", width: 16, value: (r) => r.id },
          { header: "Guest", width: 28, value: (r) => r.guest },
          { header: "Rooms", width: 14, value: (r) => r.rooms.join(", ") },
          { header: "Status", width: 13, value: (r) => r.status },
          { header: "Check-in", width: 22, value: (r) => formatLongDateTime(r.checkIn) },
          { header: "Check-out", width: 22, value: (r) => formatLongDateTime(r.checkOut) },
          { header: "Guests", width: 8, value: (r) => r.guests },
          { header: "Door events", width: 12, value: (r) => r.doorEvents },
          { header: "Flagged events", width: 14, value: (r) => r.flaggedEvents },
          { header: "Related anomalies", width: 22, value: (r) => r.anomalyIds.join(", ") },
        ], model.reservations);
        break;
      case "rooms":
        addTable(ws, [
          { header: "Room", width: 8, value: (r) => r.room },
          { header: "Floor", width: 7, value: (r) => r.floor },
          { header: "Current guest", width: 26, value: (r) => r.currentGuest ?? "" },
          { header: "Door events", width: 12, value: (r) => r.events.length },
          { header: "Flagged events", width: 14, value: (r) => r.flaggedCount },
          { header: "Anomalies", width: 11, value: (r) => r.anomalies.length },
          { header: "Open alerts", width: 11, value: (r) => r.openAnomalies },
          { header: "Card types", width: 22, value: (r) => r.cardTypes.join(", ") },
          { header: "Holders", width: 40, value: (r) => r.holders.join(", ") },
        ], model.rooms);
        break;
      case "notes":
        addTable(ws, [
          { header: "Anomaly ID", width: 14, value: (n) => n.anomalyId },
          { header: "Author", width: 18, value: (n) => n.author },
          { header: "When", width: 18, value: (n) => n.at },
          { header: "Note", width: 80, value: (n) => n.text },
        ], model.notes);
        break;
    }
  }

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}
