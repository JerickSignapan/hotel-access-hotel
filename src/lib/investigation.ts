import { addDays, formatDuration, startOfDay, toMinutes } from "@/lib/time";
import type { AccessLogEntry, Anomaly, Reservation } from "@/lib/types";

export type StayRelation =
  | "Before stay"
  | "During stay"
  | "Within grace period"
  | "After checkout"
  | "No reservation";

export interface EvidenceRow extends AccessLogEntry {
  relation: StayRelation;
  minutes: number;
}

export interface Investigation {
  evidence: EvidenceRow[];
  normalCount: number;
  flaggedCount: number;
  flaggedAfterCheckout: number;
  /** "35 min to 4 h 5 min" — only when flagged events fall after checkout. */
  timeDifference: string | null;
  /** Timeline span in minutes since epoch, aligned to whole days. */
  range: { start: number; end: number };
  stay: { start: number; end: number } | null;
}

function relationTo(minutes: number, r: Reservation | undefined, graceMinutes: number): StayRelation {
  if (!r) return "No reservation";
  const checkIn = toMinutes(r.checkIn);
  const checkOut = toMinutes(r.checkOut);
  if (minutes < checkIn) return "Before stay";
  if (minutes <= checkOut) return "During stay";
  if (minutes <= checkOut + graceMinutes) return "Within grace period";
  return "After checkout";
}

export function buildInvestigation(
  anomaly: Anomaly,
  logs: AccessLogEntry[],
  reservation: Reservation | undefined,
  graceMinutes: number
): Investigation {
  const evidence = logs
    .filter((l) => l.room === anomaly.room)
    .map((l) => {
      const minutes = toMinutes(l.openTime);
      return { ...l, minutes, relation: relationTo(minutes, reservation, graceMinutes) };
    })
    .sort((a, b) => a.minutes - b.minutes);

  const flagged = evidence.filter((e) => e.audit === "flagged");
  const after = flagged.filter((e) => e.relation === "After checkout");

  let timeDifference: string | null = null;
  if (reservation && after.length) {
    const checkOut = toMinutes(reservation.checkOut);
    const diffs = after.map((e) => e.minutes - checkOut);
    const min = formatDuration(Math.min(...diffs));
    const max = formatDuration(Math.max(...diffs));
    timeDifference = min === max ? min : `${min} to ${max}`;
  }

  const stay = reservation
    ? { start: toMinutes(reservation.checkIn), end: toMinutes(reservation.checkOut) }
    : null;
  const points = [...evidence.map((e) => e.minutes), ...(stay ? [stay.start, stay.end] : [])];
  const start = startOfDay(Math.min(...points));
  const end = addDays(startOfDay(Math.max(...points)), 1);

  return {
    evidence,
    normalCount: evidence.length - flagged.length,
    flaggedCount: flagged.length,
    flaggedAfterCheckout: after.length,
    timeDifference,
    range: { start, end },
    stay,
  };
}

/** Bullet recommendations for the AI panel. */
export function recommendationBullets(a: Anomaly) {
  if (a.recommendations?.length) return a.recommendations;
  return a.recommendation
    // Sentence ends ("…history. Next") or semicolons — not initials like "M. Reyes".
    .split(/(?<=[a-z]{2}\.)\s+(?=[A-Z])|;\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1).replace(/([^.])$/, "$1."));
}
