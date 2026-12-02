import type { RiskLevel } from "@/lib/types";

export interface AnalysisStat {
  label: string;
  value: string;
  tone?: "ok" | RiskLevel;
}

export const analysisStats: AnalysisStat[] = [
  { label: "Total records analyzed", value: "2,835" },
  { label: "Reservations matched", value: "198 of 214" },
  { label: "Unmatched door events", value: "41" },
  { label: "Normal activities", value: "2,800", tone: "ok" },
  { label: "Flagged anomalies", value: "11" },
  { label: "High-risk", value: "3", tone: "high" },
  { label: "Medium-risk", value: "4", tone: "medium" },
  { label: "Low-risk", value: "4", tone: "low" },
];

export const executiveSummary = {
  text: "Analysis identified 11 unusual access findings (35 door events) across 11 rooms. The most common pattern was door access after recorded checkout dates. Room 305 showed repeated guest-card access after checkout and requires verification, and a guest card for vacant Room 412 was used three times overnight. Most staff activity (housekeeping, front desk, maintenance) matched expected service patterns.",
  auditId: "AUD-2026-031",
  confidence: "High (0.86)",
};

/** Event totals per risk band (sum of evidence counts) plus normal activity. */
export const normalActivity = { events: 2800, share: "98.8% of events" };
