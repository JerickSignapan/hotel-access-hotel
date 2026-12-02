import { parseLocal } from "@/lib/format";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MIN = 24 * 60;

/** Minutes since epoch for a local wall-clock string (timezone-independent). */
export function toMinutes(at: string) {
  const { year, month, day, hour, minute } = parseLocal(at);
  return Date.UTC(year, month - 1, day, hour, minute) / 60000;
}

/** Midnight (in minutes) of the day containing `minutes`. */
export function startOfDay(minutes: number) {
  return Math.floor(minutes / DAY_MIN) * DAY_MIN;
}

export function addDays(minutes: number, days: number) {
  return minutes + days * DAY_MIN;
}

/** "Dec 3" for a minutes-since-epoch value. */
export function dayLabel(minutes: number) {
  const d = new Date(minutes * 60000);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "35 min", "4 h 5 min", "3 d 15 h 14 min". */
export function formatDuration(totalMinutes: number) {
  const m = Math.round(Math.abs(totalMinutes));
  if (m < 60) return `${m} min`;
  const days = Math.floor(m / DAY_MIN);
  const hours = Math.floor((m % DAY_MIN) / 60);
  const mins = m % 60;
  if (m < 2 * DAY_MIN) {
    const h = Math.floor(m / 60);
    return mins ? `${h} h ${mins} min` : `${h} h`;
  }
  return [`${days} d`, hours && `${hours} h`, mins && `${mins} min`].filter(Boolean).join(" ");
}
