/**
 * Draft → files uploaded but not submitted (hidden from history).
 * Awaiting analysis → submitted; the detection engine hasn't run yet.
 */
export type AuditRunStatus = "Draft" | "Awaiting analysis" | "Completed" | "Failed";

export interface AuditFile {
  name: string;
  sizeLabel: string;
}

export interface AuditRun {
  id: string;
  /** Local wall-clock time, "YYYY-MM-DDTHH:mm". */
  uploadedAt: string;
  doorlockReport: AuditFile;
  reservationReport: AuditFile;
  status: AuditRunStatus;
  uploadedBy: string;
  /** Present when status is "Completed". */
  result?: {
    records: number;
    anomalies: number;
    high: number;
    medium: number;
    low: number;
    reservationsMatched: string;
    durationSeconds: number;
  };
  /** Present when status is "Failed". */
  error?: string;
  /** Progress of the AI wording step (Ollama). */
  ai?: {
    status: "running" | "done" | "failed";
    done: number;
    total: number;
    model?: string;
    error?: string;
    /** Items where the AI answer failed the number check, so the rule text was kept. */
    kept?: number;
  };
  /** Imported row counts (set when a real upload is submitted). */
  imported?: { doorEvents: number; reservations: number; rooms: number; period: string };
}

/** Audit runs for Bayview Grand — Manila, newest first. */
export const auditRuns: AuditRun[] = [
  {
    id: "AUD-2026-031",
    uploadedAt: "2026-12-03T15:20",
    doorlockReport: { name: "Doorlock_Report_Dec01-03_2026.xlsx", sizeLabel: "412 KB" },
    reservationReport: { name: "Reservations_Nov27-Dec06_2026.xlsx", sizeLabel: "186 KB" },
    status: "Completed",
    uploadedBy: "Rina Villanueva",
    result: { records: 2835, anomalies: 11, high: 3, medium: 4, low: 4, reservationsMatched: "198 of 214", durationSeconds: 48 },
  },
  {
    id: "AUD-2026-030",
    uploadedAt: "2026-11-30T16:48",
    doorlockReport: { name: "Doorlock_Report_Nov28-30_2026.xlsx", sizeLabel: "389 KB" },
    reservationReport: { name: "Reservations_Nov24-Dec03_2026.xlsx", sizeLabel: "179 KB" },
    status: "Completed",
    uploadedBy: "Rina Villanueva",
    result: { records: 2611, anomalies: 7, high: 1, medium: 3, low: 3, reservationsMatched: "187 of 201", durationSeconds: 44 },
  },
  {
    id: "AUD-2026-029",
    uploadedAt: "2026-11-27T18:15",
    doorlockReport: { name: "Doorlock_Report_Nov25-27_2026.xlsx", sizeLabel: "401 KB" },
    reservationReport: { name: "Reservations_Nov21-Nov30_2026.xlsx", sizeLabel: "182 KB" },
    status: "Completed",
    uploadedBy: "J. Ramos",
    result: { records: 2734, anomalies: 9, high: 2, medium: 4, low: 3, reservationsMatched: "193 of 209", durationSeconds: 46 },
  },
  {
    id: "AUD-2026-028",
    uploadedAt: "2026-11-24T17:02",
    doorlockReport: { name: "Doorlock_Report_Nov22-24_2026.xls", sizeLabel: "596 KB" },
    reservationReport: { name: "Reservations_Nov18-Nov27_2026.xlsx", sizeLabel: "171 KB" },
    status: "Completed",
    uploadedBy: "J. Ramos",
    result: { records: 2502, anomalies: 4, high: 0, medium: 2, low: 2, reservationsMatched: "181 of 192", durationSeconds: 41 },
  },
  {
    id: "AUD-2026-027",
    uploadedAt: "2026-11-21T09:30",
    doorlockReport: { name: "Doorlock_Report_Nov19-21_2026.csv", sizeLabel: "1.1 MB" },
    reservationReport: { name: "Reservations_export.csv", sizeLabel: "64 KB" },
    status: "Failed",
    uploadedBy: "A. Cruz",
    error:
      "Reservation report is missing required columns: Room No., Check-Out Date. Export the full reservation report and upload again.",
  },
  {
    id: "AUD-2026-026",
    uploadedAt: "2026-11-18T17:40",
    doorlockReport: { name: "Doorlock_Report_Nov16-18_2026.xlsx", sizeLabel: "398 KB" },
    reservationReport: { name: "Reservations_Nov12-Nov21_2026.xlsx", sizeLabel: "175 KB" },
    status: "Completed",
    uploadedBy: "Rina Villanueva",
    result: { records: 2689, anomalies: 6, high: 1, medium: 2, low: 3, reservationsMatched: "190 of 205", durationSeconds: 45 },
  },
  {
    id: "AUD-2026-025",
    uploadedAt: "2026-11-15T16:05",
    doorlockReport: { name: "Doorlock_Report_Nov13-15_2026.xlsx", sizeLabel: "385 KB" },
    reservationReport: { name: "Reservations_Nov09-Nov18_2026.xlsx", sizeLabel: "169 KB" },
    status: "Completed",
    uploadedBy: "J. Ramos",
    result: { records: 2598, anomalies: 5, high: 0, medium: 2, low: 3, reservationsMatched: "184 of 196", durationSeconds: 43 },
  },
  {
    id: "AUD-2026-024",
    uploadedAt: "2026-11-12T17:18",
    doorlockReport: { name: "Doorlock_Report_Nov10-12_2026.xlsx", sizeLabel: "407 KB" },
    reservationReport: { name: "Reservations_Nov06-Nov15_2026.xlsx", sizeLabel: "177 KB" },
    status: "Completed",
    uploadedBy: "A. Cruz",
    result: { records: 2741, anomalies: 8, high: 2, medium: 3, low: 3, reservationsMatched: "195 of 210", durationSeconds: 47 },
  },
];

/** Only the current audit has full results in this prototype. */
export const auditsWithResults: Record<string, string> = {
  "AUD-2026-031": "/upload/results",
};
