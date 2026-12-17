import type { CardType } from "@/lib/types";

export type Sensitivity = "low" | "balanced" | "high";

export type CardRule =
  | "validate-reservation"
  | "authorised-log"
  | "require-reason"
  | "flag-if-vacant"
  | "review-unknown"
  | "always-review"
  | "log-only";

export const cardRuleLabels: Record<CardRule, string> = {
  "validate-reservation": "Validate against reservation",
  "authorised-log": "Authorised — log & audit",
  "require-reason": "Require logged reason",
  "flag-if-vacant": "Flag if room has no guest",
  "review-unknown": "Review if holder unknown",
  "always-review": "Always flag for review",
  "log-only": "Log only (no audit)",
};

export const timezones = [
  { value: "Asia/Manila", label: "Asia/Manila (UTC+08:00)" },
  { value: "Asia/Singapore", label: "Asia/Singapore (UTC+08:00)" },
  { value: "Asia/Hong_Kong", label: "Asia/Hong_Kong (UTC+08:00)" },
  { value: "Asia/Tokyo", label: "Asia/Tokyo (UTC+09:00)" },
  { value: "UTC", label: "UTC (UTC+00:00)" },
];

export interface AppSettings {
  hotelName: string;
  property: string;
  timezone: string;
  /** "HH:MM", 24-hour. Used when the reservation report has dates only. */
  standardCheckIn: string;
  /** "HH:MM", 24-hour. */
  standardCheckout: string;
  graceMinutes: number;
  /** Guest card use this many hours before the check-in day still counts as the stay (late-night / early arrivals). */
  earlyArrivalHours: number;
  /** Post-checkout access later than this is high risk (earlier is medium). */
  postCheckoutHighHours: number;
  unusualFrom: string;
  unusualTo: string;
  repeatThreshold: number;
  repeatWindowMinutes: number;
  riskSensitivity: Sensitivity;
  cardRules: Record<CardType, CardRule>;
  authorisedHolders: string[];
  /** Delete audits (guest data) this many days after upload; 0 = keep forever. */
  retentionDays: number;
  ai: {
    explanations: boolean;
    /** Which findings get AI wording; fewer = less load on the PC. */
    explainRisk: AiExplainRisk;
    executiveSummary: boolean;
    showConfidence: boolean;
    sensitivity: Sensitivity;
  };
}

export type AiExplainRisk = "high" | "high-medium" | "all";

export const aiExplainRiskLabels: Record<AiExplainRisk, string> = {
  high: "High-risk findings only (lightest)",
  "high-medium": "High and medium risk",
  all: "All findings (heaviest)",
};

/** Risk levels that get AI wording for a setting (older saved settings have none → high only). */
export function aiExplainLevels(v: AiExplainRisk | undefined): string[] {
  if (v === "all") return ["high", "medium", "low"];
  if (v === "high-medium") return ["high", "medium"];
  return ["high"];
}

export const defaultSettings: AppSettings = {
  hotelName: "Kekehyu Business Hotel",
  property: "Kekehyu Business Hotel",
  timezone: "Asia/Manila",
  standardCheckIn: "14:00",
  standardCheckout: "11:00",
  graceMinutes: 30,
  // 0 = a guest card counts from the check-in day only (the guest's first entry that day).
  earlyArrivalHours: 0,
  postCheckoutHighHours: 6,
  unusualFrom: "00:00",
  unusualTo: "05:00",
  repeatThreshold: 8,
  repeatWindowMinutes: 30,
  riskSensitivity: "balanced",
  cardRules: {
    GUEST: "validate-reservation",
    MASTER: "authorised-log",
    EMERGENCY: "flag-if-vacant",
    AUTH: "review-unknown",
  },
  authorisedHolders: ["HOUSEKEEPING", "FRONT DESK", "MAINTENANCE", "SECURITY DESK"],
  retentionDays: 365,
  ai: {
    explanations: true,
    explainRisk: "high",
    executiveSummary: true,
    showConfidence: true,
    sensitivity: "balanced",
  },
};

export type SettingsErrors = Partial<Record<keyof AppSettings, string>>;

export function validateSettings(s: AppSettings): SettingsErrors {
  const e: SettingsErrors = {};
  if (!s.hotelName.trim()) e.hotelName = "Enter the hotel name.";
  if (!s.property.trim()) e.property = "Enter the property name.";
  if (!s.standardCheckIn) e.standardCheckIn = "Enter a check-in time.";
  if (!s.standardCheckout) e.standardCheckout = "Enter a checkout time.";
  if (!Number.isInteger(s.graceMinutes) || s.graceMinutes < 0 || s.graceMinutes > 240)
    e.graceMinutes = "Use 0–240 minutes.";
  if (!Number.isInteger(s.earlyArrivalHours) || s.earlyArrivalHours < 0 || s.earlyArrivalHours > 24)
    e.earlyArrivalHours = "Use 0–24 hours.";
  if (!Number.isInteger(s.postCheckoutHighHours) || s.postCheckoutHighHours < 0 || s.postCheckoutHighHours > 24)
    e.postCheckoutHighHours = "Use 0–24 hours.";
  if (!s.unusualFrom) e.unusualFrom = "Enter a start time.";
  if (!s.unusualTo) e.unusualTo = "Enter an end time.";
  else if (s.unusualFrom && s.unusualFrom === s.unusualTo)
    e.unusualTo = "Start and end can’t be the same.";
  if (!Number.isInteger(s.repeatThreshold) || s.repeatThreshold < 2 || s.repeatThreshold > 100)
    e.repeatThreshold = "Use 2–100 openings.";
  if (!Number.isInteger(s.repeatWindowMinutes) || s.repeatWindowMinutes < 1 || s.repeatWindowMinutes > 240)
    e.repeatWindowMinutes = "Use 1–240 minutes.";
  if (!Number.isInteger(s.retentionDays) || s.retentionDays < 0 || s.retentionDays > 3650)
    e.retentionDays = "Use 0–3650 days (0 keeps data forever).";
  return e;
}

/** Normalise a staff/holder name the way the doorlock report writes it. */
export function normaliseHolder(name: string) {
  return name.trim().replace(/\s+/g, " ").toUpperCase();
}

const hour = (hhmm: string) => Number(hhmm.split(":")[0]);

/** Audit-rule view used by analysis pages (whole-hour unusual window). */
export function toAuditRules(s: AppSettings) {
  return {
    standardCheckout: s.standardCheckout,
    graceMinutes: s.graceMinutes,
    unusualHours: { start: hour(s.unusualFrom), end: hour(s.unusualTo) },
    repeatThreshold: s.repeatThreshold,
    repeatWindowMinutes: s.repeatWindowMinutes,
  };
}
