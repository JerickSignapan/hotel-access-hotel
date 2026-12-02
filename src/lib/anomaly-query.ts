import type { Anomaly, AnomalyCategory, CardType, ReviewStatus, RiskLevel } from "@/lib/types";

export const anomalyCategories: AnomalyCategory[] = [
  "Post-Checkout Access",
  "Vacant Room Access",
  "Repeated Access",
  "Unusual Time Access",
  "Guest Card Usage Review",
  "Staff Access Audit",
  "Unknown / Incomplete Record",
];

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  new: "New",
  "under-review": "Under Review",
  reviewed: "Reviewed",
  resolved: "Resolved",
  "false-positive": "False Positive",
};

export interface AnomalyFilters {
  search: string;
  day: string;
  floor: string;
  category: "all" | AnomalyCategory;
  risk: "all" | RiskLevel;
  cardType: "all" | CardType;
  status: "all" | ReviewStatus;
}

export const defaultAnomalyFilters: AnomalyFilters = {
  search: "",
  day: "all",
  floor: "all",
  category: "all",
  risk: "all",
  cardType: "all",
  status: "all",
};

/** Day of month from "Dec 3 · 11:35 AM". */
export function anomalyDay(a: Anomaly) {
  return Number(/\b(\d{1,2})\b/.exec(a.accessAt)?.[1] ?? 0);
}

export function filterAnomalies(list: Anomaly[], f: AnomalyFilters) {
  const q = f.search.trim().toLowerCase();
  return list.filter((a) => {
    if (q && ![a.id, a.room, a.guest ?? "", a.holder].some((v) => v.toLowerCase().includes(q))) {
      return false;
    }
    if (f.day !== "all" && anomalyDay(a) !== Number(f.day)) return false;
    if (f.floor !== "all" && a.floor !== Number(f.floor)) return false;
    if (f.category !== "all" && a.category !== f.category) return false;
    if (f.risk !== "all" && a.risk !== f.risk) return false;
    if (f.cardType !== "all" && a.cardType !== f.cardType) return false;
    if (f.status !== "all" && a.status !== f.status) return false;
    return true;
  });
}

function csvCell(value: string | number) {
  const s = String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function anomaliesToCsv(list: Anomaly[]) {
  const columns: [string, (a: Anomaly) => string | number][] = [
    ["Anomaly ID", (a) => a.id],
    ["Risk", (a) => a.risk],
    ["Room", (a) => a.room],
    ["Guest", (a) => a.guest ?? ""],
    ["Category", (a) => a.category],
    ["Card Type", (a) => a.cardType],
    ["Holder", (a) => a.holder],
    ["Access Date/Time", (a) => a.accessAt],
    ["Evidence", (a) => a.evidenceCount],
    ["Review Status", (a) => reviewStatusLabels[a.status]],
    ["Investigator", (a) => a.investigator ?? ""],
    ["AI Explanation", (a) => a.explanation],
    ["Recommended Action", (a) => a.recommendation],
  ];
  return [
    columns.map(([h]) => h).join(","),
    ...list.map((a) => columns.map(([, get]) => csvCell(get(a))).join(",")),
  ].join("\r\n");
}
