/**
 * Date filters built from the audit's real dates (no hard-coded days).
 * A filter value is "all", a month "YYYY-MM", or a day "YYYY-MM-DD".
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export interface DateOption {
  value: string;
  label: string;
}

const parts = (iso: string) => iso.slice(0, 10).split("-").map(Number) as [number, number, number];

/** "Aug 3" */
export function shortDay(iso: string) {
  const [, m, d] = parts(iso);
  return `${MONTHS[m - 1]} ${d}`;
}

/** "Aug 3, 2026" */
export function longDay(iso: string) {
  const [y, m, d] = parts(iso);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "Jul 30 – Aug 23, 2026" (year shown once when both ends share it). */
export function spanLabel(from: string, to: string) {
  if (from.slice(0, 10) === to.slice(0, 10)) return longDay(from);
  return from.slice(0, 4) === to.slice(0, 4)
    ? `${shortDay(from)} – ${longDay(to)}`
    : `${longDay(from)} – ${longDay(to)}`;
}

/** Every date from `from` to `to`, inclusive ("YYYY-MM-DD"). */
export function daysBetween(from: string, to: string) {
  const out: string[] = [];
  const d = new Date(`${from.slice(0, 10)}T00:00:00Z`);
  const end = to.slice(0, 10);
  for (let i = 0; i < 3660; i++) {
    const iso = d.toISOString().slice(0, 10);
    if (iso > end) break;
    out.push(iso);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/** True when a local timestamp falls on the chosen day / month. */
export function matchDate(iso: string | undefined, value: string) {
  if (value === "all") return true;
  if (!iso) return false;
  return iso.slice(0, value.length) === value;
}

/**
 * Options for a date dropdown: "all", then each day when there are few;
 * for long exports, each month plus the days of the analysed period.
 */
export function dateOptions(
  isoTimes: string[],
  opts: { short?: boolean; focus?: { from: string; to: string } | null } = {}
): DateOption[] {
  const days = [...new Set(isoTimes.map((t) => t.slice(0, 10)))].sort();
  if (!days.length) return [{ value: "all", label: "All dates" }];
  const label = opts.short ? shortDay : longDay;
  const all: DateOption = { value: "all", label: spanLabel(days[0], days[days.length - 1]) };
  if (days.length <= 31) return [all, ...days.map((d) => ({ value: d, label: label(d) }))];

  const months = [...new Set(days.map((d) => d.slice(0, 7)))];
  const focusDays = opts.focus ? days.filter((d) => d >= opts.focus!.from && d <= opts.focus!.to) : [];
  return [
    all,
    ...months.map((m) => {
      const [y, mo] = m.split("-").map(Number);
      return { value: m, label: `${MONTHS_LONG[mo - 1]} ${y}` };
    }),
    ...focusDays.map((d) => ({ value: d, label: label(d) })),
  ];
}

/** Label for a filter value: "Aug 3, 2026", "August 2026" or "All dates". */
export function dateValueLabel(value: string) {
  if (value.length === 10) return longDay(value);
  if (value.length === 7) {
    const [y, m] = value.split("-").map(Number);
    return `${MONTHS_LONG[m - 1]} ${y}`;
  }
  return "All dates";
}

/** Sorted distinct floors, for floor dropdowns. */
export function floorsOf(items: { floor: number }[]) {
  return [...new Set(items.map((i) => i.floor))].filter((f) => Number.isFinite(f)).sort((a, b) => a - b);
}
