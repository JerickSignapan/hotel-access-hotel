import { reviewStatusLabels } from "@/lib/anomaly-query";
import { formatLongDate, formatLongDateTime, formatShortDateTime } from "@/lib/format";
import { recommendationBullets } from "@/lib/investigation";
import type { ReportModel } from "./report-model";

export const pdfSections = [
  "Hotel name",
  "Audit date",
  "Report period",
  "Executive summary",
  "Key findings",
  "Risk summary",
  "Anomaly details",
  "Supporting access records",
  "Recommendations",
  "Footer & page numbers",
];

const TEAL: [number, number, number] = [15, 118, 110];
const NAVY: [number, number, number] = [12, 26, 53];
const INK: [number, number, number] = [15, 23, 42];
const SUBTLE: [number, number, number] = [100, 116, 139];
const RISK: Record<string, [number, number, number]> = {
  high: [220, 38, 38],
  medium: [217, 119, 6],
  low: [161, 98, 7],
};

/** Standard PDF fonts are WinAnsi — swap the few glyphs it lacks. */
const safe = (s: string) => s.replace(/→/g, "->").replace(/[“”]/g, '"');

/** Build the PDF in the browser; jsPDF is loaded on demand. */
export async function buildPdfReport(model: ReportModel): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;
  const contentW = W - M * 2;
  let y = 0;

  const lastTableY = () =>
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;

  function ensure(space: number) {
    if (y + space > H - 50) {
      doc.addPage();
      y = M;
    }
  }

  function heading(text: string) {
    ensure(40);
    y += 14;
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...NAVY);
    doc.text(text, M, y);
    doc.setDrawColor(...TEAL).setLineWidth(1.2).line(M, y + 5, M + 28, y + 5);
    y += 18;
  }

  function paragraph(text: string, size = 10, color = INK) {
    doc.setFont("helvetica", "normal").setFontSize(size).setTextColor(...color);
    const lines = doc.splitTextToSize(safe(text), contentW) as string[];
    lines.forEach((line) => {
      ensure(14);
      doc.text(line, M, y);
      y += size * 1.4;
    });
  }

  function bullet(text: string, indent = 10) {
    doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...INK);
    const lines = doc.splitTextToSize(safe(text), contentW - indent - 10) as string[];
    lines.forEach((line, i) => {
      ensure(14);
      if (i === 0) doc.text("•", M + indent - 8, y);
      doc.text(line, M + indent + 2, y);
      y += 14;
    });
  }

  /* ----- Cover band: hotel name, audit date, report period ----- */
  doc.setFillColor(...NAVY).rect(0, 0, W, 104, "F");
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(255, 255, 255);
  doc.text("Hotel Access Audit Report", M, 46);
  doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(203, 213, 225);
  doc.text(safe(model.hotelName), M, 66);
  doc.text(
    `Audit ${model.auditId} · Audit date ${formatLongDate(model.auditRunAt)} · Report period ${model.period}`,
    M,
    82
  );
  doc.setFontSize(9).text(`Scope: ${model.scope}`, M, 96);
  y = 130;

  /* ----- Executive summary ----- */
  heading("Executive summary");
  paragraph(model.summary);
  y += 4;
  paragraph(
    `Confidence: ${model.confidence}. Findings need human verification before any action; a flag is not a finding of wrongdoing.`,
    9,
    SUBTLE
  );

  /* ----- Key findings ----- */
  heading("Key findings");
  const key = model.anomalies.filter((a) => a.risk === "high");
  (key.length ? key : model.anomalies.slice(0, 3)).forEach((a) =>
    bullet(`${a.id} · ${a.category} · Room ${a.room}: ${a.shortExplanation}`)
  );
  if (!model.anomalies.length) paragraph("No anomalies in this export scope.", 10, SUBTLE);

  /* ----- Risk summary ----- */
  heading("Risk summary");
  const bands = (["high", "medium", "low"] as const).map((r) => {
    const list = model.anomalies.filter((a) => a.risk === r);
    return [
      r[0].toUpperCase() + r.slice(1),
      String(list.length),
      String(list.reduce((s, a) => s + a.evidenceCount, 0)),
    ];
  });
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["Risk level", "Findings", "Flagged door events"]],
    body: bands,
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 5 },
    headStyles: { fillColor: TEAL },
    tableWidth: 320,
  });
  y = lastTableY() + 10;
  paragraph(
    model.stats.map((s) => `${s.label}: ${s.value}`).join("   ·   "),
    8.5,
    SUBTLE
  );

  /* ----- Anomaly details ----- */
  heading("Anomaly details");
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["ID", "Risk", "Category", "Room", "Holder", "Access", "Status", "AI explanation"]],
    body: model.anomalies.map((a) => [
      a.id,
      a.risk.toUpperCase(),
      a.category,
      a.room,
      a.holder,
      a.accessAt,
      reviewStatusLabels[a.status],
      safe(a.explanation),
    ]),
    styles: { fontSize: 7.5, cellPadding: 4, valign: "top" },
    headStyles: { fillColor: TEAL },
    columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: 38 }, 3: { cellWidth: 30 }, 7: { cellWidth: 170 } },
    didParseCell: (d) => {
      if (d.section === "body" && d.column.index === 1) {
        d.cell.styles.textColor = RISK[String(d.cell.raw).toLowerCase()] ?? INK;
        d.cell.styles.fontStyle = "bold";
      }
    },
  });
  y = lastTableY() + 6;

  /* ----- Supporting access records ----- */
  heading("Supporting access records");
  const evidence = model.logs.filter((l) => l.audit === "flagged");
  paragraph(`${evidence.length} flagged door events linked to the findings above.`, 9, SUBTLE);
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M },
    head: [["Open time", "Room", "Holder", "Card", "Issuer", "Open way", "Anomaly"]],
    body: evidence.map((l) => [
      formatShortDateTime(l.openTime),
      l.room,
      l.holder,
      l.cardType,
      l.issuer,
      l.openWay,
      l.anomalyId ?? "",
    ]),
    styles: { fontSize: 7.5, cellPadding: 3.5 },
    headStyles: { fillColor: TEAL },
  });
  y = lastTableY() + 6;

  /* ----- Recommendations ----- */
  heading("Recommendations");
  model.anomalies.forEach((a) => {
    ensure(30);
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...INK);
    doc.text(safe(`${a.id} · ${a.category} · Room ${a.room}`), M, y);
    y += 14;
    recommendationBullets(a).forEach((r) => bullet(r, 14));
    y += 4;
  });

  /* ----- Footer & page numbers ----- */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(227, 232, 239).setLineWidth(0.5).line(M, H - 32, W - M, H - 32);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...SUBTLE);
    doc.text(safe(`${model.hotelName} · ${model.auditId} · Generated ${formatLongDateTime(model.generatedAt)}`), M, H - 20);
    doc.text(`Page ${i} of ${pages}`, W - M, H - 20, { align: "right" });
  }

  return doc.output("blob");
}
