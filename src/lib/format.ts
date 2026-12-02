const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Timestamps in mock data are local wall-clock strings ("2026-12-03T23:56").
 * They are formatted by string parsing so output never shifts with the
 * viewer's timezone.
 */
export function parseLocal(at: string) {
  const [date, time = "00:00"] = at.split("T");
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return { year, month, day, hour, minute };
}

export function formatTime12(hour: number, minute: number) {
  const suffix = hour < 12 ? "AM" : "PM";
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:${String(minute).padStart(2, "0")} ${suffix}`;
}

/** "Dec 3 · 11:56 PM" */
export function formatShortDateTime(at: string) {
  const { month, day, hour, minute } = parseLocal(at);
  return `${MONTHS[month - 1]} ${day} · ${formatTime12(hour, minute)}`;
}

/** A real Date shown in the hotel's timezone as "Dec 3 · 4:12 PM". */
export function formatDateInZone(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  return `${parts.month} ${parts.day} · ${parts.hour}:${parts.minute} ${parts.dayPeriod}`;
}

/** A real Date as the hotel's wall-clock "YYYY-MM-DDTHH:mm". */
export function localIsoInZone(date: Date, timeZone: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((x) => [x.type, x.value])
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/** Current local time as "YYYY-MM-DDTHH:mm" (browser clock). */
export function nowLocal() {
  const n = new Date();
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}T${pad(n.getHours())}:${pad(n.getMinutes())}`;
}

/** "Dec 3, 2026" */
export function formatLongDate(at: string) {
  const { year, month, day } = parseLocal(at);
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

/** "Dec 3, 2026 · 11:56 PM" */
export function formatLongDateTime(at: string) {
  const { year, month, day, hour, minute } = parseLocal(at);
  return `${MONTHS[month - 1]} ${day}, ${year} · ${formatTime12(hour, minute)}`;
}
