import type { AnomalyCategory, RiskLevel } from "@/lib/types";
import { auditRules } from "./settings";

export type KpiTone = "teal" | "orange" | "red" | "navy";

export interface Kpi {
  id: string;
  value: string;
  label: string;
  tone: KpiTone;
  chip: { text: string; tone: "neutral" | "orange" | "red" };
  trend: number[];
}

export const kpis: Kpi[] = [
  {
    id: "events",
    value: "2,835",
    label: "Total access events",
    tone: "teal",
    chip: { text: "+4.2% vs last audit", tone: "neutral" },
    trend: [5, 9, 7, 10, 8, 11, 12],
  },
  {
    id: "anomalies",
    value: "11",
    label: "Anomalies detected",
    tone: "orange",
    chip: { text: "+4 vs last audit", tone: "orange" },
    trend: [8, 6, 3, 7, 4, 6, 9],
  },
  {
    id: "high-risk",
    value: "3",
    label: "High-risk alerts",
    tone: "red",
    chip: { text: "+2 vs last audit", tone: "red" },
    trend: [7, 8, 5, 8, 4, 5, 10],
  },
  {
    id: "rooms",
    value: "128",
    label: "Rooms audited",
    tone: "navy",
    chip: { text: "All floors", tone: "neutral" },
    trend: [7, 9, 8, 4, 10, 9, 11],
  },
  {
    id: "vacant",
    value: "6",
    label: "Vacant room access",
    tone: "orange",
    chip: { text: "3 rooms", tone: "orange" },
    trend: [6, 7, 5, 7, 6, 8, 11],
  },
  {
    id: "post-checkout",
    value: "5",
    label: "Post-checkout access",
    tone: "red",
    chip: { text: "2 rooms", tone: "red" },
    trend: [5, 6, 6, 7, 5, 7, 12],
  },
];

/** Door openings per hour (index = hour of day, 0–23). */
export const hourlyActivityByDay: Record<string, number[]> = {
  "Dec 1": [11, 8, 5, 5, 9, 8, 23, 52, 60, 56, 57, 52, 46, 50, 43, 35, 42, 47, 58, 66, 58, 46, 42, 23],
  "Dec 2": [10, 8, 6, 5, 8, 9, 26, 58, 67, 60, 62, 56, 49, 55, 46, 38, 45, 51, 63, 70, 62, 50, 44, 24],
  "Dec 3": [12, 5, 10, 11, 7, 7, 24, 55, 65, 57, 58, 58, 51, 46, 42, 36, 46, 53, 62, 65, 65, 55, 40, 21],
};

export const activityDays = Object.keys(hourlyActivityByDay);

/** Combined hourly openings across all days in the audit window. */
export const hourlyActivityCombined: number[] = Array.from({ length: 24 }, (_, h) =>
  activityDays.reduce((sum, day) => sum + hourlyActivityByDay[day][h], 0)
);

/** Hours [start, end) flagged as the unusual-hours window (Settings → Audit rules). */
export const unusualHours = auditRules.unusualHours;

export const anomalyCategoryColors: Record<AnomalyCategory, string> = {
  "Post-Checkout Access": "#1e3a6e",
  "Vacant Room Access": "#0f766e",
  "No Sales Recorded": "#b45309",
  "Repeated Access": "#38a0dc",
  "Unusual Time Access": "#6d4bd0",
  "Guest Card Usage Review": "#c2408a",
  "Staff Access Audit": "#7b8597",
  "Unknown / Incomplete Record": "#c4cad5",
};

export interface RoomRisk {
  room: string;
  flaggedEvents: number;
  risk: RiskLevel;
}

export const roomRisk: RoomRisk[] = [
  { room: "208", flaggedEvents: 14, risk: "medium" },
  { room: "501", flaggedEvents: 6, risk: "low" },
  { room: "305", flaggedEvents: 4, risk: "high" },
  { room: "412", flaggedEvents: 3, risk: "high" },
  { room: "216", flaggedEvents: 2, risk: "high" },
  { room: "212", flaggedEvents: 1, risk: "medium" },
  { room: "309", flaggedEvents: 1, risk: "low" },
  { room: "310", flaggedEvents: 1, risk: "low" },
];
