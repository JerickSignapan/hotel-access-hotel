export type RiskLevel = "high" | "medium" | "low";

export type ReviewStatus =
  | "new"
  | "under-review"
  | "reviewed"
  | "resolved"
  | "false-positive";

export type CardType = "GUEST" | "MASTER" | "EMERGENCY" | "AUTH";

export type AnomalyCategory =
  | "Post-Checkout Access"
  | "Vacant Room Access"
  | "No Sales Recorded"
  | "Repeated Access"
  | "Unusual Time Access"
  | "Guest Card Usage Review"
  | "Staff Access Audit"
  | "Unknown / Incomplete Record";

export interface Anomaly {
  id: string;
  risk: RiskLevel;
  room: string;
  floor: number;
  guest: string | null;
  cardType: CardType;
  holder: string;
  /** Display date/time, e.g. "Dec 3 · 11:35 AM" */
  accessAt: string;
  /** Same moment as local wall-clock "YYYY-MM-DDTHH:mm:ss" (for date filters). */
  accessAtIso?: string;
  category: AnomalyCategory;
  evidenceCount: number;
  status: ReviewStatus;
  /** One-line explanation used in dashboard tables. */
  shortExplanation: string;
  /** e.g. "Checked Out", "No active reservation", "Vacant (no reservation)" */
  reservationStatus: string;
  /** e.g. "Dec 3, 2026 · 11:00 AM"; null when there is no related stay. */
  relatedCheckout: string | null;
  /** Full plain-language explanation (AI-written once Ollama has run). */
  explanation: string;
  /** True when `explanation` was written by the AI model. */
  aiExplained?: boolean;
  recommendation: string;
  /** Assigned reviewer's display name, if any. */
  investigator?: string;
  /** Assigned reviewer's user id (matches `Investigator.id`). */
  investigatorId?: string;
  /** Reservation the flagged card/room is tied to, if any. */
  reservationId?: string;
  /** Bullet-point recommendations; falls back to splitting `recommendation`. */
  recommendations?: string[];
}

export type ReservationStatus = "Checked In" | "Checked Out" | "Reserved" | "Cancelled" | "No Show";

export interface Reservation {
  id: string;
  /** Booking number from the PMS export; null when the report leaves it blank. */
  number?: string | null;
  guest: string;
  rooms: string[];
  status: ReservationStatus;
  /** Local wall-clock times, "YYYY-MM-DDTHH:mm". */
  checkIn: string;
  checkOut: string;
  guests: number;
  /** Grand Total from the PMS export (sales for the stay); null when the report has no total column. */
  grandTotal?: number | null;
}

/** A user who can be assigned to review findings. */
export interface Investigator {
  id: string;
  name: string;
}

/** Most recent audit-trail entry, for "Status set to … by … · time" lines. */
export interface TrailEntry {
  text: string;
  at: string;
}

export interface InvestigationNote {
  id: string;
  anomalyId: string;
  author: string;
  /** Display timestamp, e.g. "Dec 3 · 4:12 PM". */
  at: string;
  text: string;
}

/** "pending" = imported but not analysed yet. */
export type AuditResult = "normal" | "flagged" | "staff-normal" | "pending";

export type HolderKind = "guest" | "staff" | "unknown";

export interface AccessLogEntry {
  id: string;
  community: string;
  building: string;
  floor: number;
  room: string;
  holder: string;
  holderKind: HolderKind;
  issuer: string;
  cardType: CardType;
  openWay: "Card" | "Mobile key" | "QR code";
  /** Lock record type as exported, e.g. "Unlock", "BLE". */
  recordType: string;
  /** Local wall-clock time, "YYYY-MM-DDTHH:mm" (seconds optional). */
  openTime: string;
  audit: AuditResult;
  /** Finding this event is evidence for, when flagged. */
  anomalyId?: string;
  /** Holder exactly as exported, before clean-up (e.g. "GUEDT", "Hk"). */
  holderRaw?: string;
  /** Room cell as exported (e.g. "double - 101"). */
  roomLabel?: string;
  /** "Record From" column (Other / QR Master / Unknown). */
  recordFrom?: string;
}

export type ValidationLevel = "ok" | "warn" | "error";

export interface ValidationCheck {
  label: string;
  value: string;
  level: ValidationLevel;
}
