import { Badge } from "@/components/ui/badge";
import type {
  AuditResult,
  CardType,
  ReservationStatus,
  ReviewStatus,
  RiskLevel,
} from "@/lib/types";
import { cn } from "@/lib/utils";

/* ---------- Risk ---------- */

const riskStyles: Record<RiskLevel, { label: string; pill: string; dot: string }> = {
  high: { label: "High", pill: "bg-risk-high-soft text-risk-high", dot: "bg-risk-high" },
  medium: {
    label: "Medium",
    pill: "bg-risk-medium-soft text-risk-medium-text",
    dot: "bg-risk-medium",
  },
  low: { label: "Low", pill: "bg-risk-low-soft text-risk-low-text", dot: "bg-risk-low" },
};

export function RiskBadge({
  risk,
  suffix,
  className,
}: {
  risk: RiskLevel;
  /** e.g. "risk" → "High risk" */
  suffix?: string;
  className?: string;
}) {
  const s = riskStyles[risk];
  return (
    <Badge
      className={cn("h-[26px] gap-1.5 px-2.5 text-[13px] font-semibold", s.pill, className)}
    >
      <span className={cn("size-[7px] rounded-full", s.dot)} aria-hidden />
      {s.label}
      {suffix ? ` ${suffix}` : null}
    </Badge>
  );
}

export const riskColor: Record<RiskLevel, string> = {
  high: "var(--risk-high)",
  medium: "var(--risk-medium)",
  low: "var(--risk-low)",
};

/* ---------- Review status ---------- */

const statusStyles: Record<ReviewStatus, { label: string; className: string }> = {
  new: { label: "New", className: "bg-info-soft text-info" },
  "under-review": { label: "Under Review", className: "bg-secondary text-ink-soft" },
  reviewed: { label: "Reviewed", className: "bg-ok-soft text-ok" },
  resolved: { label: "Resolved", className: "bg-ok-soft text-ok" },
  "false-positive": { label: "False Positive", className: "bg-secondary text-subtle" },
};

export function StatusBadge({ status, className }: { status: ReviewStatus; className?: string }) {
  const s = statusStyles[status];
  return (
    <Badge className={cn("h-6 px-2.5 text-[12.5px] font-semibold", s.className, className)}>
      {s.label}
    </Badge>
  );
}

/* ---------- Door-event audit result ---------- */

const auditStyles: Record<AuditResult, { label: string; className: string; dot: string }> = {
  normal: { label: "Normal", className: "bg-ok-soft text-ok", dot: "bg-[#16a34a]" },
  flagged: { label: "Flagged", className: "bg-risk-high-soft text-risk-high", dot: "bg-risk-high" },
  "staff-normal": {
    label: "Staff · normal",
    className: "bg-secondary text-ink-soft",
    dot: "bg-subtle",
  },
  pending: { label: "Not analysed", className: "bg-info-soft text-info", dot: "bg-info" },
};

export function AuditBadge({
  result,
  withDot = false,
  className,
}: {
  result: AuditResult;
  withDot?: boolean;
  className?: string;
}) {
  const s = auditStyles[result];
  return (
    <Badge className={cn("h-6 gap-1.5 px-2.5 text-[12.5px] font-semibold", s.className, className)}>
      {withDot && <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden />}
      {s.label}
    </Badge>
  );
}

/* ---------- Reservation status ---------- */

const reservationStyles: Record<ReservationStatus, string> = {
  "Checked In": "bg-teal-soft text-teal",
  "Checked Out": "bg-[#e6edf7] text-[#1e3a6e]",
  Reserved: "bg-violet-soft text-violet",
  Cancelled: "bg-secondary text-subtle",
  "No Show": "bg-risk-medium-soft text-risk-medium-text",
};

export function ReservationStatusBadge({
  status,
  className,
}: {
  status: ReservationStatus;
  className?: string;
}) {
  return (
    <Badge
      className={cn("h-6 px-2.5 text-[12.5px] font-semibold", reservationStyles[status], className)}
    >
      {status}
    </Badge>
  );
}

/* ---------- Card type ---------- */

const cardTypeStyles: Record<CardType, string> = {
  GUEST: "bg-teal-soft text-teal",
  MASTER: "bg-[#e6eaf1] text-[#1e293b]",
  EMERGENCY: "bg-risk-high-soft text-risk-high",
  AUTH: "bg-violet-soft text-violet",
};

export function CardTypeBadge({ type, className }: { type: CardType; className?: string }) {
  return (
    <Badge
      className={cn(
        "h-5 rounded px-2 text-[11px] font-bold tracking-[0.04em]",
        cardTypeStyles[type],
        className
      )}
    >
      {type}
    </Badge>
  );
}
