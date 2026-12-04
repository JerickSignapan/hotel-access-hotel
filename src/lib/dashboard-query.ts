/**
 * Dashboard filters (from the URL) and the numbers they produce.
 * Unfiltered, the dashboard shows the metrics stored by the analysis
 * (with "vs last audit" chips); filtered, they are recomputed here.
 */
import { daysBetween, shortDay } from "@/lib/date-filter";
import type { AccessLogEntry, Anomaly, AnomalyCategory, CardType, RiskLevel } from "@/lib/types";
import { anomalyCategories } from "@/lib/anomaly-query";

export interface DashboardFilter {
  floor: string;
  room: string;
  risk: "all" | RiskLevel;
  card: "all" | CardType;
  category: "all" | AnomalyCategory;
}

const CARDS: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];

export function parseDashboardFilter(sp: Record<string, string | string[] | undefined>): DashboardFilter {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "all");
  const risk = one("risk");
  const card = one("card");
  const category = one("category");
  return {
    floor: /^\d{1,3}$/.test(one("floor")) ? one("floor") : "all",
    room: /^\d{1,6}$/.test(one("room")) ? one("room") : "all",
    risk: risk === "high" || risk === "medium" || risk === "low" ? risk : "all",
    card: (CARDS as string[]).includes(card) ? (card as CardType) : "all",
    category: (anomalyCategories as string[]).includes(category) ? (category as AnomalyCategory) : "all",
  };
}

export const isFiltered = (f: DashboardFilter) => Object.values(f).some((v) => v !== "all");

export function filterDashboardAnomalies(list: Anomaly[], f: DashboardFilter) {
  return list.filter(
    (a) =>
      (f.floor === "all" || a.floor === Number(f.floor)) &&
      (f.room === "all" || a.room === f.room) &&
      (f.risk === "all" || a.risk === f.risk) &&
      (f.card === "all" || a.cardType === f.card) &&
      (f.category === "all" || a.category === f.category)
  );
}

/** Door events only have floor, room and card type — risk/category don't apply. */
export function filterDashboardEvents(list: AccessLogEntry[], f: DashboardFilter) {
  return list.filter(
    (e) =>
      (f.floor === "all" || e.floor === Number(f.floor)) &&
      (f.room === "all" || e.room === f.room) &&
      (f.card === "all" || e.cardType === f.card)
  );
}

type Kpi = {
  id: string;
  value: string;
  label: string;
  tone: "teal" | "orange" | "red" | "navy";
  chip: { text: string; tone: "neutral" | "orange" | "red" };
  trend: number[];
};

/** KPIs, hourly activity and room ranking for a filtered view. */
export function filteredDashboard(
  events: AccessLogEntry[],
  anomalies: Anomaly[],
  period: { from: string; to: string },
  base: Kpi[]
) {
  const inPeriod = events.filter((e) => e.openTime.slice(0, 10) >= period.from && e.openTime.slice(0, 10) <= period.to);
  const days = daysBetween(period.from, period.to).slice(-7);
  const onDay = (iso: string | undefined, d: string) => (iso ?? "").startsWith(d);

  const hourlyByDay: Record<string, number[]> = {};
  for (const d of days) hourlyByDay[shortDay(d)] = Array(24).fill(0);
  for (const e of inPeriod) {
    const row = hourlyByDay[shortDay(e.openTime)];
    if (row && days.includes(e.openTime.slice(0, 10))) row[Number(e.openTime.slice(11, 13))]++;
  }

  const of = (c: AnomalyCategory) => anomalies.filter((a) => a.category === c);
  const vacant = of("Vacant Room Access");
  const post = of("Post-Checkout Access");
  const high = anomalies.filter((a) => a.risk === "high");
  const rooms = (l: { room: string }[]) => new Set(l.map((x) => x.room)).size;
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const chip = { text: "Filtered", tone: "neutral" as const };
  const values: Record<string, Pick<Kpi, "value" | "chip" | "trend">> = {
    events: {
      value: inPeriod.length.toLocaleString(),
      chip,
      trend: days.map((d) => inPeriod.filter((e) => onDay(e.openTime, d)).length),
    },
    anomalies: {
      value: String(anomalies.length),
      chip,
      trend: days.map((d) => anomalies.filter((a) => onDay(a.accessAtIso, d)).length),
    },
    "high-risk": {
      value: String(high.length),
      chip,
      trend: days.map((d) => high.filter((a) => onDay(a.accessAtIso, d)).length),
    },
    rooms: {
      value: String(rooms(inPeriod)),
      chip: { text: plural(new Set(inPeriod.map((e) => e.floor)).size, "floor"), tone: "neutral" },
      trend: days.map((d) => rooms(inPeriod.filter((e) => onDay(e.openTime, d)))),
    },
    vacant: {
      value: String(vacant.length),
      chip: { text: plural(rooms(vacant), "room"), tone: vacant.length ? "orange" : "neutral" },
      trend: days.map((d) => vacant.filter((a) => onDay(a.accessAtIso, d)).length),
    },
    "post-checkout": {
      value: String(post.length),
      chip: { text: plural(rooms(post), "room"), tone: post.length ? "red" : "neutral" },
      trend: days.map((d) => post.filter((a) => onDay(a.accessAtIso, d)).length),
    },
  };
  const kpis = base.map((k) => ({ ...k, ...(values[k.id] ?? {}) }));

  const order: Record<RiskLevel, number> = { high: 3, medium: 2, low: 1 };
  const byRoom = new Map<string, { flaggedEvents: number; risk: RiskLevel }>();
  for (const a of anomalies) {
    const cur = byRoom.get(a.room) ?? { flaggedEvents: 0, risk: "low" as RiskLevel };
    byRoom.set(a.room, {
      flaggedEvents: cur.flaggedEvents + a.evidenceCount,
      risk: order[a.risk] > order[cur.risk] ? a.risk : cur.risk,
    });
  }
  const roomRisk = [...byRoom.entries()]
    .map(([room, v]) => ({ room, ...v }))
    .sort((a, b) => b.flaggedEvents - a.flaggedEvents)
    .slice(0, 8);

  return { kpis, hourlyByDay, roomRisk };
}
