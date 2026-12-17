/**
 * Rule-based detection engine.
 *
 * Takes the imported door events and reservations of one audit and decides,
 * event by event, whether the access fits a stay or a staff duty. Flagged
 * events are grouped into findings (anomalies). Pure — no database access —
 * so it can be tested on its own and run from a script.
 */
import { formatLongDateTime, formatShortDateTime, formatTime12, parseLocal } from "@/lib/format";
import { rangeLabel } from "@/lib/import/report";
import type { AppSettings, CardRule } from "@/lib/settings";
import type {
  AccessLogEntry,
  Anomaly,
  AnomalyCategory,
  AuditResult,
  CardType,
  Reservation,
  RiskLevel,
} from "@/lib/types";

/* ---------- Inputs & outputs ---------- */

export type EngineEvent = Pick<
  AccessLogEntry,
  "id" | "room" | "floor" | "holder" | "holderKind" | "holderRaw" | "cardType" | "openTime"
>;
export type EngineReservation = Pick<Reservation, "id" | "number" | "guest" | "rooms" | "status" | "checkIn" | "checkOut" | "grandTotal">;

export interface PreviousAudit {
  records: number;
  anomalies: number;
  high: number;
}

export interface EngineMetrics {
  kpis: {
    id: string;
    value: string;
    label: string;
    tone: "teal" | "orange" | "red" | "navy";
    chip: { text: string; tone: "neutral" | "orange" | "red" };
    trend: number[];
  }[];
  hourlyByDay: Record<string, number[]>;
  roomRisk: { room: string; flaggedEvents: number; risk: RiskLevel }[];
  stats: { label: string; value: string; tone?: "ok" | RiskLevel }[];
  summary: { text: string; confidence: string };
  period: string;
}

export interface EngineResult {
  /** Findings without review state (status is always "new"). */
  anomalies: (Omit<Anomaly, "investigator" | "investigatorId">)[];
  /** Per-event verdicts for events inside the analysed period. */
  verdicts: Map<string, { audit: Exclude<AuditResult, "pending">; anomalyId?: string }>;
  metrics: EngineMetrics;
  result: {
    records: number;
    anomalies: number;
    high: number;
    medium: number;
    low: number;
    reservationsMatched: string;
  };
  period: { from: string; to: string };
}

export class AnalysisError extends Error {}

/* ---------- Time helpers (local wall-clock strings, compared as UTC) ---------- */

const MIN = 60_000;
const toMin = (iso: string) => {
  const { year, month, day, hour, minute } = parseLocal(iso);
  return Date.UTC(year, month - 1, day, hour || 0, minute || 0) / MIN;
};
const dateOf = (iso: string) => iso.slice(0, 10);
const hhmmToMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLabel = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
};
function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function hoursText(minutes: number) {
  if (minutes < 60) return `${Math.round(minutes)} minutes`;
  const h = minutes / 60;
  return h < 48 ? `${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}` : `${Math.round(h / 24)} days`;
}
function timeSpan(first: string, last: string) {
  const a = parseLocal(first);
  const b = parseLocal(last);
  // Same minute (seconds apart) reads as one moment.
  if (first.slice(0, 16) === last.slice(0, 16)) return `at ${formatShortDateTime(first)}`;
  if (dateOf(first) === dateOf(last)) {
    return `between ${formatTime12(a.hour, a.minute)} and ${formatTime12(b.hour, b.minute)} on ${dayLabel(dateOf(first))}`;
  }
  return `between ${formatShortDateTime(first)} and ${formatShortDateTime(last)}`;
}
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

const RISK_ORDER: Record<RiskLevel, number> = { high: 3, medium: 2, low: 1 };
const maxRisk = (a: RiskLevel, b: RiskLevel) => (RISK_ORDER[a] >= RISK_ORDER[b] ? a : b);

/* ---------- Classification ---------- */

type Context =
  | { kind: "no-stay" }
  | { kind: "post-checkout"; stay: EngineReservation; minutesAfter: number }
  | { kind: "vacant-after"; stay: EngineReservation }
  | { kind: "no-sales"; stay: EngineReservation }
  | { kind: "not-staying"; stay: EngineReservation }
  | { kind: "occupied"; stay: EngineReservation }
  | { kind: "vacant" }
  | { kind: "emergency" }
  | { kind: "card-in-vacant"; stay: EngineReservation | null }
  | { kind: "unknown-holder" }
  | { kind: "review" }
  | { kind: "repeated"; count: number };

interface Flag {
  category: AnomalyCategory;
  risk: RiskLevel;
  context: Context;
  /** Events with the same key can be grouped into one finding. */
  key: string;
}

const OCCUPYING = new Set(["Checked Out", "Checked In", "Reserved"]);
/** Minutes after a checkout during which a guest card is "post-checkout" rather than "vacant room". */
const POST_CHECKOUT_WINDOW = 24 * 60;
/** Flagged events of one kind further apart than this become separate findings. */
const GROUP_GAP = 6 * 60;
/** A guest card opening a room with no reservation this many times (in one finding) is high risk. */
const GUEST_NO_RESERVATION_HIGH = 2;

export function runEngine(
  input: {
    auditId: string;
    events: EngineEvent[];
    reservations: EngineReservation[];
    settings: AppSettings;
    previous?: PreviousAudit | null;
  }
): EngineResult {
  const { settings } = input;
  if (!input.events.length) throw new AnalysisError("The doorlock report has no door events to analyse.");
  if (!input.reservations.length) throw new AnalysisError("The reservation report has no reservations to compare against.");

  /* Period: only the dates both reports cover can be judged. */
  const evFrom = input.events.reduce((m, e) => (e.openTime < m ? e.openTime : m), input.events[0].openTime);
  const evTo = input.events.reduce((m, e) => (e.openTime > m ? e.openTime : m), input.events[0].openTime);
  const resFrom = input.reservations.reduce((m, r) => (r.checkIn < m ? r.checkIn : m), input.reservations[0].checkIn);
  const resTo = input.reservations.reduce((m, r) => (r.checkOut > m ? r.checkOut : m), input.reservations[0].checkOut);
  const from = dateOf(evFrom > resFrom ? evFrom : resFrom);
  const to = dateOf(evTo < resTo ? evTo : resTo);
  if (from > to) {
    throw new AnalysisError(
      `The reports don't cover the same dates: door events run ${rangeLabel(evFrom, evTo)}, reservations ${rangeLabel(resFrom, resTo)}. Export both reports for the same period and upload again.`
    );
  }
  const inPeriod = (iso: string) => dateOf(iso) >= from && dateOf(iso) <= to;
  const events = input.events.filter((e) => inPeriod(e.openTime)).sort((a, b) => a.openTime.localeCompare(b.openTime));

  /* Stays per room. */
  const staysByRoom = new Map<string, EngineReservation[]>();
  const otherByRoom = new Map<string, EngineReservation[]>();
  for (const r of input.reservations) {
    const target = OCCUPYING.has(r.status) ? staysByRoom : otherByRoom;
    for (const room of r.rooms) {
      const list = target.get(room) ?? [];
      list.push(r);
      target.set(room, list);
    }
  }
  staysByRoom.forEach((l) => l.sort((a, b) => a.checkIn.localeCompare(b.checkIn)));

  const sensitivity = settings.riskSensitivity;
  const grace = settings.graceMinutes * (sensitivity === "low" ? 2 : sensitivity === "high" ? 0.5 : 1);
  const unusualFrom = hhmmToMin(settings.unusualFrom);
  const unusualTo = hhmmToMin(settings.unusualTo);
  const isUnusual = (iso: string) => {
    const { hour, minute } = parseLocal(iso);
    const m = hour * 60 + minute;
    return unusualFrom < unusualTo ? m >= unusualFrom && m < unusualTo : m >= unusualFrom || m < unusualTo;
  };
  const authorised = new Set(settings.authorisedHolders.map((h) => h.toUpperCase()));

  const matchedStays = new Set<string>();
  // Stay bounds in minutes, computed once (a year has thousands of stays).
  const span = new Map<string, { start: number; end: number }>();
  for (const r of input.reservations) {
    // Reports often have dates only: arriving any time on the check-in day counts as the stay.
    span.set(r.id, { start: Math.min(toMin(r.checkIn), toMin(`${dateOf(r.checkIn)}T00:00`)), end: toMin(r.checkOut) });
  }
  const early = (settings.earlyArrivalHours ?? 0) * 60;
  const highAfter = (settings.postCheckoutHighHours ?? 2) * 60;
  /** The stay covering this moment; `allowEarly` = guest cards may open the room before the check-in day. */
  const stayAt = (room: string, iso: string, allowEarly = false) => {
    const t = toMin(iso);
    return (staysByRoom.get(room) ?? []).find((s) => {
      const b = span.get(s.id)!;
      return t >= b.start - (allowEarly ? early : 0) && t <= b.end + grace;
    });
  };

  function guestCheck(e: EngineEvent): Flag | null {
    const t = toMin(e.openTime);
    const stay = stayAt(e.room, e.openTime, true);
    if (stay) {
      matchedStays.add(stay.id);
      // A guest was in the room, but the stay shows no sales.
      if (stay.grandTotal === 0) {
        return { category: "No Sales Recorded", risk: "high", context: { kind: "no-sales", stay }, key: `nosale:${stay.id}` };
      }
      return null;
    }
    const night = isUnusual(e.openTime);
    const past = (staysByRoom.get(e.room) ?? []).filter((s) => span.get(s.id)!.end < t);
    const last = past[past.length - 1];
    if (last) {
      const after = t - toMin(last.checkOut);
      if (after <= POST_CHECKOUT_WINDOW) {
        return {
          category: "Post-Checkout Access",
          risk: after > highAfter || night ? "high" : "medium",
          context: { kind: "post-checkout", stay: last, minutesAfter: after },
          key: `post:${last.id}`,
        };
      }
      return {
        category: "Vacant Room Access",
        risk: night ? "high" : "medium",
        context: { kind: "vacant-after", stay: last },
        key: `vacant:${last.id}`,
      };
    }
    const cancelled = (otherByRoom.get(e.room) ?? []).find(
      (s) => t >= toMin(`${dateOf(s.checkIn)}T00:00`) && t <= toMin(s.checkOut)
    );
    if (cancelled) {
      return {
        category: "Vacant Room Access",
        risk: night ? "high" : "medium",
        context: { kind: "not-staying", stay: cancelled },
        key: `cancel:${cancelled.id}`,
      };
    }
    return { category: "Vacant Room Access", risk: night ? "high" : "medium", context: { kind: "no-stay" }, key: "none" };
  }

  function check(e: EngineEvent): { audit: "normal" | "staff-normal" } | Flag {
    const rule: CardRule = settings.cardRules[e.cardType as CardType] ?? "review-unknown";
    const known = e.holderKind === "staff" || authorised.has(e.holder.toUpperCase());
    const okAudit = e.cardType === "GUEST" ? "normal" : "staff-normal";

    switch (rule) {
      case "log-only":
        return { audit: okAudit };
      case "always-review":
        return { category: "Staff Access Audit", risk: "low", context: { kind: "review" }, key: `review:${e.cardType}` };
      case "validate-reservation":
        return guestCheck(e) ?? { audit: "normal" };
      case "require-reason":
        return { category: "Staff Access Audit", risk: "medium", context: { kind: "emergency" }, key: `reason:${e.cardType}` };
      case "flag-if-vacant": {
        // Fine while a guest is staying (service, lock-outs); a room with no guest is checked.
        if (stayAt(e.room, e.openTime)) return { audit: okAudit };
        const t = toMin(e.openTime);
        const past = (staysByRoom.get(e.room) ?? []).filter((s) => toMin(s.checkOut) < t);
        return {
          category: "Staff Access Audit",
          risk: isUnusual(e.openTime) ? "high" : "medium",
          context: { kind: "card-in-vacant", stay: past.at(-1) ?? null },
          key: `vacant-card:${e.cardType}`,
        };
      }
      case "authorised-log":
      case "review-unknown": {
        if (!known) {
          return {
            category: "Unknown / Incomplete Record",
            risk: rule === "authorised-log" ? "medium" : "low",
            context: { kind: "unknown-holder" },
            key: `unknown:${e.cardType}`,
          };
        }
        if (isUnusual(e.openTime)) {
          const stay = stayAt(e.room, e.openTime);
          return {
            category: "Unusual Time Access",
            risk: stay ? "medium" : "low",
            context: stay ? { kind: "occupied", stay } : { kind: "vacant" },
            key: `night:${e.holder}`,
          };
        }
        return { audit: "staff-normal" };
      }
    }
  }

  /* 1. Per-event rules. */
  const flags = new Map<string, Flag>();
  const verdicts: EngineResult["verdicts"] = new Map();
  for (const e of events) {
    const r = check(e);
    if ("audit" in r) verdicts.set(e.id, { audit: r.audit });
    else flags.set(e.id, r);
  }

  /* 2. Repeated access: too many openings of one room in a short window. */
  const byRoom = new Map<string, EngineEvent[]>();
  for (const e of events) {
    const list = byRoom.get(e.room);
    if (list) list.push(e);
    else byRoom.set(e.room, [e]);
  }
  for (const [, list] of byRoom) {
    let start = 0;
    for (let end = 0; end < list.length; end++) {
      while (toMin(list[end].openTime) - toMin(list[start].openTime) > settings.repeatWindowMinutes) start++;
      const count = end - start + 1;
      if (count >= settings.repeatThreshold) {
        for (let i = start; i <= end; i++) {
          const id = list[i].id;
          if (!flags.has(id)) {
            flags.set(id, { category: "Repeated Access", risk: "medium", context: { kind: "repeated", count }, key: "repeat" });
            verdicts.delete(id);
          }
        }
      }
    }
  }

  /* 3. Group flagged events into findings. */
  type Group = { events: EngineEvent[]; flag: Flag; risk: RiskLevel };
  const groups: Group[] = [];
  const open = new Map<string, Group>();
  for (const e of events) {
    const f = flags.get(e.id);
    if (!f) continue;
    const gk = `${e.room}|${f.category}|${f.key}`;
    const g = open.get(gk);
    const lastT = g ? toMin(g.events[g.events.length - 1].openTime) : 0;
    if (g && toMin(e.openTime) - lastT <= GROUP_GAP) {
      g.events.push(e);
      g.risk = maxRisk(g.risk, f.risk);
      if (f.context.kind === "repeated" && g.flag.context.kind === "repeated") {
        g.flag = { ...g.flag, context: { kind: "repeated", count: Math.max(g.flag.context.count, f.context.count) } };
      }
    } else {
      const ng: Group = { events: [e], flag: f, risk: f.risk };
      groups.push(ng);
      open.set(gk, ng);
    }
  }
  // Repeated entries with a staff card into a room with no guest (3+ in one finding) are high risk.
  for (const g of groups) if (g.flag.context.kind === "card-in-vacant" && g.events.length >= 3) g.risk = "high";
  // A guest card used again and again (2+) on a room with no reservation is high risk, day or night.
  for (const g of groups) {
    if (g.flag.category === "Vacant Room Access" && g.events.length >= GUEST_NO_RESERVATION_HIGH) g.risk = "high";
  }
  groups.sort(
    (a, b) => RISK_ORDER[b.risk] - RISK_ORDER[a.risk] || b.events[0].openTime.localeCompare(a.events[0].openTime)
  );

  const [, year, num] = input.auditId.split("-");
  const width = groups.length > 99 ? 3 : 2;
  const periodText = rangeLabel(from, to);
  const anomalies = groups.map((g, i) => {
    const id = `AN-${(year ?? "").slice(-2)}${num ?? ""}-${String(i + 1).padStart(width, "0")}`;
    g.events.forEach((e) => verdicts.set(e.id, { audit: "flagged", anomalyId: id }));
    return describe(id, g.events, g.flag, g.risk, settings, periodText);
  });

  /* 4. Metrics for the dashboard and results pages. */
  const counts = { high: 0, medium: 0, low: 0 };
  anomalies.forEach((a) => counts[a.risk]++);
  const flaggedEvents = flags.size;

  const staysInPeriod = input.reservations.filter(
    (r) => OCCUPYING.has(r.status) && dateOf(r.checkOut) >= from && dateOf(r.checkIn) <= to
  );
  const doorRooms = new Set(events.map((e) => e.room));
  const reservationsMatched = `${staysInPeriod.filter((r) => matchedStays.has(r.id)).length} of ${staysInPeriod.length}`;
  const unmatchedGuest = events.filter((e) => e.cardType === "GUEST" && flags.get(e.id)?.category === "Vacant Room Access").length;

  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const lastDays = days.slice(-7);
  const perDay = (pick: (date: string) => number) => lastDays.map(pick);
  const firstDay = (a: (typeof anomalies)[number]) => dateOf(a.accessAtIso ?? "");

  const hourlyByDay: Record<string, number[]> = {};
  for (const d of lastDays) hourlyByDay[dayLabel(d)] = Array(24).fill(0);
  for (const e of events) {
    const row = hourlyByDay[dayLabel(dateOf(e.openTime))];
    if (row && lastDays.includes(dateOf(e.openTime))) row[parseLocal(e.openTime).hour]++;
  }

  const roomFlags = new Map<string, { n: number; risk: RiskLevel }>();
  groups.forEach((g) => {
    const room = g.events[0].room;
    const cur = roomFlags.get(room) ?? { n: 0, risk: "low" as RiskLevel };
    roomFlags.set(room, { n: cur.n + g.events.length, risk: maxRisk(cur.risk, g.risk) });
  });
  const roomRisk = [...roomFlags.entries()]
    .map(([room, v]) => ({ room, flaggedEvents: v.n, risk: v.risk }))
    .sort((a, b) => b.flaggedEvents - a.flaggedEvents || RISK_ORDER[b.risk] - RISK_ORDER[a.risk])
    .slice(0, 8);

  const byCategory = (c: AnomalyCategory) => anomalies.filter((a) => a.category === c);
  const vacant = byCategory("Vacant Room Access");
  const post = byCategory("Post-Checkout Access");
  const rooms = (list: typeof anomalies) => new Set(list.map((a) => a.room)).size;
  const floors = new Set(events.map((e) => e.floor)).size;
  const prev = input.previous;
  const delta = (now: number, before: number | undefined, pct = false) => {
    if (before === undefined) return "First audit";
    if (pct) {
      if (!before) return "First audit";
      const p = ((now - before) / before) * 100;
      return `${p >= 0 ? "+" : ""}${p.toFixed(1)}% vs last audit`;
    }
    const d = now - before;
    return `${d >= 0 ? "+" : ""}${d} vs last audit`;
  };
  const upTone = (now: number, before: number | undefined, tone: "orange" | "red") =>
    before !== undefined && now > before ? tone : "neutral";

  const kpis: EngineMetrics["kpis"] = [
    {
      id: "events",
      value: events.length.toLocaleString(),
      label: "Total access events",
      tone: "teal",
      chip: { text: delta(events.length, prev?.records, true), tone: "neutral" },
      trend: perDay((d) => events.filter((e) => dateOf(e.openTime) === d).length),
    },
    {
      id: "anomalies",
      value: String(anomalies.length),
      label: "Anomalies detected",
      tone: "orange",
      chip: { text: delta(anomalies.length, prev?.anomalies), tone: upTone(anomalies.length, prev?.anomalies, "orange") },
      trend: perDay((d) => anomalies.filter((a) => firstDay(a) === d).length),
    },
    {
      id: "high-risk",
      value: String(counts.high),
      label: "High-risk alerts",
      tone: "red",
      chip: { text: delta(counts.high, prev?.high), tone: upTone(counts.high, prev?.high, "red") },
      trend: perDay((d) => anomalies.filter((a) => a.risk === "high" && firstDay(a) === d).length),
    },
    {
      id: "rooms",
      value: String(doorRooms.size),
      label: "Rooms audited",
      tone: "navy",
      chip: { text: `${floors} floor${floors === 1 ? "" : "s"}`, tone: "neutral" },
      trend: perDay((d) => new Set(events.filter((e) => dateOf(e.openTime) === d).map((e) => e.room)).size),
    },
    {
      id: "vacant",
      value: String(vacant.length),
      label: "Vacant room access",
      tone: "orange",
      chip: { text: `${rooms(vacant)} room${rooms(vacant) === 1 ? "" : "s"}`, tone: vacant.length ? "orange" : "neutral" },
      trend: perDay((d) => vacant.filter((a) => firstDay(a) === d).length),
    },
    {
      id: "post-checkout",
      value: String(post.length),
      label: "Post-checkout access",
      tone: "red",
      chip: { text: `${rooms(post)} room${rooms(post) === 1 ? "" : "s"}`, tone: post.length ? "red" : "neutral" },
      trend: perDay((d) => post.filter((a) => firstDay(a) === d).length),
    },
  ];

  const stats: EngineMetrics["stats"] = [
    { label: "Total records analyzed", value: events.length.toLocaleString() },
    { label: "Reservations matched", value: reservationsMatched },
    { label: "Unmatched door events", value: unmatchedGuest.toLocaleString() },
    { label: "Guest entries with ₱0 sales", value: byCategory("No Sales Recorded").reduce((n, a) => n + a.evidenceCount, 0).toLocaleString() },
    { label: "Normal activities", value: (events.length - flaggedEvents).toLocaleString(), tone: "ok" },
    { label: "Flagged anomalies", value: String(anomalies.length) },
    { label: "High-risk", value: String(counts.high), tone: "high" },
    { label: "Medium-risk", value: String(counts.medium), tone: "medium" },
    { label: "Low-risk", value: String(counts.low), tone: "low" },
  ];

  return {
    anomalies,
    verdicts,
    period: { from, to },
    result: { records: events.length, anomalies: anomalies.length, ...counts, reservationsMatched },
    metrics: {
      kpis,
      hourlyByDay,
      roomRisk,
      stats,
      summary: {
        text: summaryText(anomalies, events.length, flaggedEvents, periodText, doorRooms.size, staysInPeriod.length, reservationsMatched),
        confidence: "Rule-based",
      },
      period: periodText,
    },
  };
}

/* ---------- Wording ---------- */

function describe(
  id: string,
  evs: EngineEvent[],
  flag: Flag,
  risk: RiskLevel,
  settings: AppSettings,
  periodText: string
): EngineResult["anomalies"][number] {
  const first = evs[0];
  const last = evs[evs.length - 1];
  const n = evs.length;
  const room = first.room;
  const span = timeSpan(first.openTime, last.openTime);
  const holders = [...new Set(evs.map((e) => e.holder))];
  const holder = holders.length === 1 ? holders[0] : `${holders[0]} + ${holders.length - 1} more`;
  const cardTypes = [...new Set(evs.map((e) => e.cardType))];
  const card = cardTypes.length === 1 ? `${cardTypes[0].toLowerCase()} card` : "cards";
  const night = `${formatTime12(...hm(settings.unusualFrom))}–${formatTime12(...hm(settings.unusualTo))}`;
  const ctx = flag.context;
  const stay = "stay" in ctx ? ctx.stay : null;
  const ref = stay ? (stay.number ? `reservation ${stay.number}` : "the reservation") : "";
  const guestName = stay && !/name not in report/i.test(stay.guest) ? stay.guest : null;

  let short: string;
  let explanation: string;
  let recs: string[];
  let reservationStatus: string;

  switch (ctx.kind) {
    case "post-checkout":
      reservationStatus = "Checked Out";
      short = `Guest card opened the room ${times(n)} after the ${formatTime12(...hmOf(ctx.stay.checkOut))} checkout, with no new reservation.`;
      explanation = `Room ${room} recorded ${n} guest-card opening${n === 1 ? "" : "s"} ${span}, starting ${hoursText(ctx.minutesAfter)} after ${guestName ? `${guestName}’s` : "the"} checkout on ${formatLongDateTime(ctx.stay.checkOut)} (${ref}). No later reservation covers this time. A guest card would normally stop working at checkout, so this should be verified with the front desk.`;
      recs = [
        "Ask the front desk whether a late checkout was granted.",
        "Check the card’s encoded expiry and block the card if it is still active.",
        `Review Room ${room}’s complete access history for that day.`,
      ];
      break;
    case "vacant-after":
      reservationStatus = "No active reservation";
      short = `Guest card opened a vacant room ${times(n)}; last checkout was ${formatShortDateTime(ctx.stay.checkOut)}.`;
      explanation = `Room ${room} has had no active reservation since ${formatLongDateTime(ctx.stay.checkOut)}, yet a guest card opened the door ${times(n)} ${span}. The last stay was ${ref}${guestName ? ` for ${guestName}` : ""}. There may be a valid explanation — for example a stay missing from the export — but it should be verified.`;
      recs = [
        `Check the PMS for a stay in Room ${room} on these dates that is missing from the reservation export.`,
        "Identify who the guest card was last issued to and block it if it should have expired.",
        `Review corridor CCTV for Floor ${first.floor} at the times shown.`,
      ];
      break;
    case "no-sales":
      reservationStatus = `${ctx.stay.status} · ₱0 Grand Total`;
      short = `Guest card opened the room ${times(n)} during a stay with ₱0 sales.`;
      explanation = `Room ${room} was opened ${times(n)} with a guest card ${span}, during ${ref}${guestName ? ` for ${guestName}` : ""} (${formatLongDateTime(ctx.stay.checkIn)} to ${formatLongDateTime(ctx.stay.checkOut)}). The reservation’s Grand Total is ₱0, so a guest used the room but no sale was recorded. The hotel has no complimentary rooms, so this should be verified.`;
      recs = [
        `Check ${ref} in Cloudbeds: who created it and why the Grand Total is ₱0.`,
        "Ask the front desk who issued the guest card and whether payment was collected.",
        "Compare with the cashier report for the same dates.",
      ];
      break;
    case "not-staying":
      reservationStatus = ctx.stay.status;
      short = `Guest card used on a ${ctx.stay.status.toLowerCase()} booking’s room ${times(n)}.`;
      explanation = `Room ${room} was opened ${times(n)} with a guest card ${span}. The only booking for the room on these dates is ${ref}, marked ${ctx.stay.status}, so no guest should have been staying.`;
      recs = [
        `Confirm in the PMS whether ${ref} was really ${ctx.stay.status.toLowerCase()}.`,
        "Find out who was issued a guest card for this room and why.",
      ];
      break;
    case "no-stay":
      reservationStatus = "Vacant (no reservation)";
      short = `Guest card opened a room with no reservation ${times(n)}.`;
      explanation = `Room ${room} has no reservation in the uploaded report for ${periodText}, yet a guest card opened the door ${times(n)} ${span}. Guest cards should only work during a stay. Either the reservation report is missing this room’s stays, or the room was used without a booking.`;
      recs = [
        `Check the PMS for stays in Room ${room} that are missing from the reservation export.`,
        `Ask the front desk who was issued a guest card for Room ${room}.`,
        `Review corridor CCTV for Floor ${first.floor} at the times shown.`,
      ];
      break;
    case "occupied":
      reservationStatus = "Checked In";
      short = `${holder} entered an occupied room ${times(n)} during unusual hours (${night}).`;
      explanation = `${holder} opened Room ${room} ${times(n)} ${span}, inside the unusual-hours window (${night}), while the room was occupied${guestName ? ` by ${guestName}` : ""} (${ref}). Staff entering an occupied room at night is unusual unless the guest asked for service.`;
      recs = [
        "Check whether the guest requested service at this time.",
        `Ask ${holder} for the reason and note it on this finding.`,
      ];
      break;
    case "vacant":
      reservationStatus = "Vacant (no reservation)";
      short = `${holder} opened a vacant room ${times(n)} during unusual hours (${night}).`;
      explanation = `${holder} opened Room ${room} ${times(n)} ${span}, inside the unusual-hours window (${night}). The room had no guest at the time. This is often routine (turn-down, maintenance) but should be logged.`;
      recs = [`Confirm the duty assignment for ${holder} at this time.`];
      break;
    case "emergency":
      reservationStatus = "—";
      short = `Emergency card used ${times(n)}; the reason must be logged.`;
      explanation = `An EMERGENCY card opened Room ${room} ${times(n)} ${span}. Settings require a logged reason for emergency cards, and the doorlock export has no reason field, so this use needs to be matched to an incident log.`;
      recs = ["Match this use to the security or front-desk incident log.", "Add the reason as an investigation note."];
      break;
    case "card-in-vacant": {
      reservationStatus = "Vacant (no reservation)";
      const lastStay = ctx.stay ? ` The last guest checked out on ${formatLongDateTime(ctx.stay.checkOut)}.` : "";
      short = `${cardTypes.join("/")} card opened a room with no guest ${times(n)}.`;
      explanation = `Room ${room} was opened ${times(n)} ${span} with a ${card} held by ${holder}, while no guest was registered in the room.${lastStay} Settings flag this card type only when the room has no guest, so these entries need a reason (maintenance, inspection, set-up).`;
      recs = [
        `Ask ${holder} why the room was entered${n > 1 ? " repeatedly" : ""}.`,
        "Match the times to a maintenance, inspection or housekeeping log.",
        `Review corridor CCTV for Floor ${first.floor} if no reason is found.`,
      ];
      break;
    }
    case "unknown-holder": {
      const raw = [...new Set(evs.map((e) => e.holderRaw || "(blank)"))].slice(0, 3).join(", ");
      reservationStatus = "—";
      short = `${cardTypes.join("/")} card with an unknown holder (${raw}) opened the room ${times(n)}.`;
      explanation = `Room ${room} was opened ${times(n)} ${span} with a ${card} whose holder (“${raw}”) is blank or not on the authorised-holder list in Settings. The doorlock record is incomplete, so it’s not possible to tell who entered.`;
      recs = [
        "Identify who held the card at that time.",
        "If the holder is a regular staff name, add it to Authorised holders in Settings.",
      ];
      break;
    }
    case "review":
      reservationStatus = "—";
      short = `${cardTypes.join("/")} card use flagged for review (${times(n)}).`;
      explanation = `Room ${room} was opened ${times(n)} ${span} with a ${card} held by ${holder}. Settings mark every use of this card type for review.`;
      recs = ["Confirm the reason for this card use."];
      break;
    case "repeated":
      reservationStatus = "—";
      short = `Room opened ${ctx.count} times within ${settings.repeatWindowMinutes} minutes.`;
      explanation = `Room ${room} was opened ${ctx.count} times within ${settings.repeatWindowMinutes} minutes (${span}), at or above the threshold of ${settings.repeatThreshold} set in Settings. Repeated openings can mean a faulty lock, a card being tried by someone else, or a guest having trouble.`;
      recs = ["Check the lock for faults.", "Ask the front desk whether the guest reported a card problem."];
      break;
  }

  return {
    id,
    risk,
    room,
    floor: first.floor,
    guest: guestName,
    cardType: first.cardType,
    holder,
    accessAt: formatShortDateTime(first.openTime),
    accessAtIso: first.openTime,
    category: flag.category,
    evidenceCount: n,
    status: "new",
    shortExplanation: short,
    reservationStatus,
    relatedCheckout: stay && ctx.kind !== "not-staying" ? formatLongDateTime(stay.checkOut) : null,
    explanation,
    aiExplained: false,
    recommendation: recs.join(" "),
    recommendations: recs,
    reservationId: stay?.id,
  };
}

function hm(hhmm: string): [number, number] {
  const [h, m] = hhmm.split(":").map(Number);
  return [h, m || 0];
}
function hmOf(iso: string): [number, number] {
  const { hour, minute } = parseLocal(iso);
  return [hour, minute];
}

function summaryText(
  anomalies: EngineResult["anomalies"],
  records: number,
  flaggedEvents: number,
  periodText: string,
  rooms: number,
  stays: number,
  matched: string
) {
  if (!anomalies.length) {
    return `Analysis of ${records.toLocaleString()} door events across ${rooms} room${rooms === 1 ? "" : "s"} for ${periodText} found no unusual access. ${matched} reservations had matching guest-card activity.`;
  }
  const cats = new Map<string, number>();
  anomalies.forEach((a) => cats.set(a.category, (cats.get(a.category) ?? 0) + 1));
  const top = [...cats.entries()].sort((a, b) => b[1] - a[1])[0];
  const high = anomalies.filter((a) => a.risk === "high");
  const flaggedRooms = new Set(anomalies.map((a) => a.room));
  const parts = [
    `Analysis of ${records.toLocaleString()} door events for ${periodText} identified ${anomalies.length} unusual access finding${anomalies.length === 1 ? "" : "s"} (${flaggedEvents.toLocaleString()} door events) across ${flaggedRooms.size} room${flaggedRooms.size === 1 ? "" : "s"}.`,
    `The most common pattern was ${top[0].toLowerCase()} (${top[1]} finding${top[1] === 1 ? "" : "s"}).`,
  ];
  if (high.length) {
    const hr = [...new Set(high.map((a) => a.room))].slice(0, 3).join(", ");
    parts.push(`${high.length} finding${high.length === 1 ? " is" : "s are"} high-risk, in room${hr.includes(",") ? "s" : ""} ${hr}, and should be verified first.`);
  }
  parts.push(`${matched} reservations in the period had matching guest-card activity.`);
  if (stays === 0 || rooms < 3) {
    parts.push("Coverage is limited — check that both reports include all rooms for the same dates.");
  }
  return parts.join(" ");
}
