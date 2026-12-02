import type { AccessLogEntry, AuditResult, CardType, HolderKind } from "@/lib/types";

/**
 * Sample of the doorlock report for AUD-2026-031 (Dec 1–3, 2026).
 * Hand-written rows cover the design screenshot and every anomaly's
 * evidence; the rest is deterministic filler so the sample reaches 170 rows.
 */

export const FULL_REPORT_ROWS = 2835;
export const SAMPLE_SIZE = 170;

const A_CRUZ = "Front Desk — A. Cruz";
const J_RAMOS = "Front Desk — J. Ramos";
const SYSTEM = "System";

type Seed = {
  room: string;
  holder: string;
  issuer: string;
  at: string;
  cardType?: CardType;
  openWay?: "Card" | "Mobile key";
  audit?: AuditResult;
  holderKind?: HolderKind;
  anomalyId?: string;
};

const d = (day: number, hhmm: string) => `2026-12-0${day}T${hhmm}`;

/** Most recent rows, exactly as shown in the Access Logs design. */
const screenshotRows: Seed[] = [
  { room: "303", holder: "Isabel Cruz", issuer: A_CRUZ, at: d(3, "23:56") },
  { room: "501", holder: "Grace Uy", issuer: J_RAMOS, at: d(3, "22:49") },
  { room: "403", holder: "Nina Aquino", issuer: J_RAMOS, at: d(3, "21:58"), openWay: "Mobile key" },
  { room: "404", holder: "Hannah Lee", issuer: A_CRUZ, at: d(3, "21:47"), openWay: "Mobile key" },
  { room: "313", holder: "Sofia Ramos", issuer: A_CRUZ, at: d(3, "21:43") },
  { room: "213", holder: "Yuki Mori", issuer: A_CRUZ, at: d(3, "21:43") },
  { room: "313", holder: "Sofia Ramos", issuer: A_CRUZ, at: d(3, "20:35"), openWay: "Mobile key" },
  { room: "306", holder: "Jose Bautista", issuer: J_RAMOS, at: d(3, "19:48"), openWay: "Mobile key" },
  { room: "208", holder: "Maria Santos", issuer: A_CRUZ, at: d(3, "19:17") },
  { room: "501", holder: "Grace Uy", issuer: J_RAMOS, at: d(3, "19:00") },
  { room: "207", holder: "Ramon Santos", issuer: A_CRUZ, at: d(3, "17:48") },
  { room: "511", holder: "Ravi Patel", issuer: A_CRUZ, at: d(3, "17:39") },
];

const flagged = (anomalyId: string, s: Omit<Seed, "audit" | "anomalyId">): Seed => ({
  ...s,
  audit: "flagged",
  anomalyId,
});

/** Evidence rows for each finding (35 flagged events in total). */
const anomalyRows: Seed[] = [
  // AN-1203-01 · Room 305 post-checkout (plus its normal context)
  { room: "305", holder: "Juan Dela Cruz", issuer: A_CRUZ, at: d(1, "14:22") },
  {
    room: "305",
    holder: "HOUSEKEEPING",
    issuer: SYSTEM,
    at: d(2, "09:05"),
    cardType: "MASTER",
    audit: "staff-normal",
    holderKind: "staff",
  },
  { room: "305", holder: "Juan Dela Cruz", issuer: A_CRUZ, at: d(2, "20:40") },
  ...["11:35", "13:12", "14:40", "15:05"].map((t) =>
    flagged("AN-1203-01", { room: "305", holder: "Juan Dela Cruz", issuer: A_CRUZ, at: d(3, t) })
  ),
  // AN-1203-02 · Room 412 vacant, unnamed guest card
  ...["02:14", "02:31", "02:47"].map((t) =>
    flagged("AN-1203-02", {
      room: "412",
      holder: "Card G-88213 (no name)",
      holderKind: "unknown",
      issuer: J_RAMOS,
      at: d(3, t),
    })
  ),
  // AN-1202-06 · Room 216 guest card after checkout
  ...["21:52", "22:05"].map((t) =>
    flagged("AN-1202-06", { room: "216", holder: "Liza Gomez", issuer: A_CRUZ, at: d(2, t) })
  ),
  // AN-1203-04 · Room 507 MASTER overnight
  flagged("AN-1203-04", {
    room: "507",
    holder: "M. Reyes (Night Manager)",
    holderKind: "staff",
    issuer: SYSTEM,
    cardType: "MASTER",
    at: d(3, "03:42"),
  }),
  // AN-1202-03 · Room 208, 14 openings in 26 minutes
  ...Array.from({ length: 14 }, (_, i) => {
    const minute = 10 + i * 2;
    return flagged("AN-1202-03", {
      room: "208",
      holder: "Maria Santos",
      issuer: A_CRUZ,
      at: d(2, `21:${String(minute).padStart(2, "0")}`),
    });
  }),
  // AN-1202-09 · Room 212 EMERGENCY card
  flagged("AN-1202-09", {
    room: "212",
    holder: "SECURITY DESK",
    holderKind: "staff",
    issuer: SYSTEM,
    cardType: "EMERGENCY",
    at: d(2, "19:45"),
  }),
  // AN-1202-07 · Room 402 post-checkout
  flagged("AN-1202-07", { room: "402", holder: "Kenji Tanaka", issuer: J_RAMOS, at: d(2, "12:20") }),
  // AN-1203-10 · Room 501 housekeeping repeats
  ...["10:05", "10:12", "10:20", "10:28", "10:36", "10:44"].map((t) =>
    flagged("AN-1203-10", {
      room: "501",
      holder: "HOUSEKEEPING",
      holderKind: "staff",
      issuer: SYSTEM,
      cardType: "MASTER",
      at: d(3, t),
    })
  ),
  // AN-1203-08 · Room 314 unusual time
  flagged("AN-1203-08", { room: "314", holder: "Paolo Rivera", issuer: J_RAMOS, at: d(3, "04:10") }),
  // AN-1202-05 · Room 309 blank holder
  flagged("AN-1202-05", {
    room: "309",
    holder: "(blank)",
    holderKind: "unknown",
    issuer: "—",
    at: d(2, "16:20"),
  }),
  // AN-1201-11 · Room 310 unlisted AUTH holder
  flagged("AN-1201-11", {
    room: "310",
    holder: "AUTH-07",
    holderKind: "unknown",
    issuer: SYSTEM,
    cardType: "AUTH",
    at: d(1, "17:30"),
  }),
];

/* ---------- Deterministic filler ---------- */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * In-house guests and the audit days (1–3) their stay covers.
 * `arrivesAt` = check-in hour on the first listed day (no events before it).
 */
const guestPool: {
  holder: string;
  rooms: string[];
  days: number[];
  issuer: string;
  arrivesAt?: number;
}[] = [
  { holder: "Isabel Cruz", rooms: ["303"], days: [1, 2, 3], issuer: A_CRUZ },
  { holder: "Grace Uy", rooms: ["501"], days: [1, 2, 3], issuer: J_RAMOS },
  { holder: "Nina Aquino", rooms: ["403"], days: [1, 2, 3], issuer: J_RAMOS },
  { holder: "Hannah Lee", rooms: ["404"], days: [2, 3], issuer: A_CRUZ, arrivesAt: 14 },
  { holder: "Sofia Ramos", rooms: ["313"], days: [1, 2, 3], issuer: A_CRUZ },
  { holder: "Yuki Mori", rooms: ["213"], days: [1, 2, 3], issuer: A_CRUZ },
  { holder: "Jose Bautista", rooms: ["306"], days: [1, 2, 3], issuer: J_RAMOS },
  { holder: "Maria Santos", rooms: ["208"], days: [2, 3], issuer: A_CRUZ, arrivesAt: 14 },
  { holder: "Ramon Santos", rooms: ["206", "207"], days: [1, 2, 3], issuer: A_CRUZ, arrivesAt: 14 },
  { holder: "Ravi Patel", rooms: ["511", "512", "513"], days: [2, 3], issuer: A_CRUZ, arrivesAt: 14 },
  { holder: "Paolo Rivera", rooms: ["314"], days: [1, 2, 3], issuer: J_RAMOS, arrivesAt: 14 },
  // Checked out Dec 2 at 11:00 — Dec 1 only.
  { holder: "Kenji Tanaka", rooms: ["402"], days: [1], issuer: J_RAMOS },
  { holder: "Emily Chen", rooms: ["302"], days: [1], issuer: A_CRUZ },
  { holder: "Ana Lim", rooms: ["309"], days: [1, 2], issuer: J_RAMOS },
];

const staffPool = ["HOUSEKEEPING", "HOUSEKEEPING", "HOUSEKEEPING", "MAINTENANCE", "FRONT DESK"];

function fillerRows(count: number): Seed[] {
  const rand = mulberry32(20261203);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const rows: Seed[] = [];

  for (let i = 0; i < count; i++) {
    const guest = pick(guestPool);
    const day = pick(guest.days);
    const room = pick(guest.rooms);
    // Outside the unusual-hours window; Dec 3 stays before the screenshot rows.
    const firstHour = guest.arrivesAt && day === guest.days[0] ? guest.arrivesAt : 6;
    const lastHour = day === 3 ? 16 : 23;
    const hour = firstHour + Math.floor(rand() * (lastHour - firstHour + 1));
    const minute = Math.floor(rand() * 60);
    const at = d(day, `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);

    if (rand() < 0.15) {
      rows.push({
        room,
        holder: pick(staffPool),
        holderKind: "staff",
        issuer: SYSTEM,
        cardType: "MASTER",
        audit: "staff-normal",
        at: d(day, `${String(8 + Math.floor(rand() * 8)).padStart(2, "0")}:${String(minute).padStart(2, "0")}`),
      });
    } else {
      rows.push({
        room,
        holder: guest.holder,
        issuer: guest.issuer,
        openWay: rand() < 0.3 ? "Mobile key" : "Card",
        at,
      });
    }
  }
  return rows;
}

function toEntry(s: Seed, i: number): AccessLogEntry {
  return {
    id: `EV-${String(i + 1).padStart(4, "0")}`,
    community: "Bayview Grand",
    building: "Tower A",
    floor: Math.floor(Number(s.room) / 100),
    room: s.room,
    holder: s.holder,
    holderKind: s.holderKind ?? "guest",
    issuer: s.issuer,
    cardType: s.cardType ?? "GUEST",
    openWay: s.openWay ?? "Card",
    recordType: "Unlock",
    openTime: s.at,
    audit: s.audit ?? "normal",
    anomalyId: s.anomalyId,
  };
}

const handWritten = [...screenshotRows, ...anomalyRows];

export const accessLogs: AccessLogEntry[] = [
  ...handWritten,
  ...fillerRows(SAMPLE_SIZE - handWritten.length),
].map(toEntry);
