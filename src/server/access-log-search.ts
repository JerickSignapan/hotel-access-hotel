import "server-only";

import type { Filter } from "mongodb";

import type { AccessLogFilters, SortState } from "@/lib/access-log-query";
import type { CardType, HolderKind } from "@/lib/types";
import { collections } from "./db";
import type { AccessEventDoc } from "./mongo";

/**
 * Access Logs read from MongoDB a page at a time: a year of door events for every
 * room is ~50,000 rows, far too many to send to the browser at once.
 */

export const PAGE_SIZE = 12;
const CARDS: CardType[] = ["GUEST", "MASTER", "EMERGENCY", "AUTH"];
const HOLDERS: HolderKind[] = ["guest", "staff", "unknown"];

type Params = Record<string, string | string[] | undefined>;
const one = (sp: Params, k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

/** Filters, sort and page from the URL (every value checked; unknown values fall back). */
export function parseAccessLogParams(sp: Params): { filters: AccessLogFilters; sort: SortState; page: number } {
  const day = one(sp, "day");
  const card = one(sp, "card");
  const holder = one(sp, "holder");
  const show = one(sp, "show");
  return {
    filters: {
      search: one(sp, "q").slice(0, 100),
      day: /^\d{4}-\d{2}(-\d{2})?$/.test(day) ? day : "all",
      floor: /^\d{1,3}$/.test(one(sp, "floor")) ? one(sp, "floor") : "all",
      cardType: (CARDS as string[]).includes(card) ? (card as CardType) : "all",
      holderKind: (HOLDERS as string[]).includes(holder) ? (holder as HolderKind) : "all",
      onlyFlagged: show === "flagged",
      onlyNormal: show === "normal",
    },
    sort: {
      key: one(sp, "sort") === "room" ? "room" : "openTime",
      dir: one(sp, "dir") === "asc" ? "asc" : "desc",
    },
    page: Math.max(1, Math.min(100_000, Number(one(sp, "page")) || 1)),
  };
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function accessLogQuery(auditId: string, f: AccessLogFilters): Filter<AccessEventDoc> {
  const q: Filter<AccessEventDoc> = { auditId };
  const and: Filter<AccessEventDoc>[] = [];
  if (f.search.trim()) {
    const re = new RegExp(escape(f.search.trim()), "i");
    and.push({ $or: [{ room: re }, { holder: re }, { issuer: re }] });
  }
  if (f.day !== "all") and.push({ openTime: { $regex: `^${escape(f.day)}` } });
  if (f.floor !== "all") and.push({ floor: Number(f.floor) });
  if (f.cardType !== "all") and.push({ cardType: f.cardType });
  if (f.holderKind !== "all") and.push({ holderKind: f.holderKind });
  if (f.onlyFlagged) and.push({ audit: "flagged" });
  if (f.onlyNormal) and.push({ audit: { $ne: "flagged" } });
  return and.length ? { ...q, $and: and } : q;
}

function sortSpec(sort: SortState): Record<string, 1 | -1> {
  const dir = sort.dir === "asc" ? 1 : -1;
  // Ties: newest first, then id so paging is stable.
  return sort.key === "room" ? { room: dir, openTime: -1, _id: 1 } : { openTime: dir, _id: 1 };
}

/** One page of matching events, the match count and the audit's total. */
export async function searchAccessEvents(auditId: string, f: AccessLogFilters, sort: SortState, page: number) {
  const { accessEvents } = await collections();
  const query = accessLogQuery(auditId, f);
  const [total, matching] = await Promise.all([
    accessEvents.countDocuments({ auditId }),
    accessEvents.countDocuments(query),
  ]);
  const pageCount = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const docs = await accessEvents
    .find(query, { sort: sortSpec(sort), skip: (current - 1) * PAGE_SIZE, limit: PAGE_SIZE })
    // Rooms are numbers stored as text: compare them as numbers.
    .collation({ locale: "en", numericOrdering: true })
    .toArray();
  return {
    rows: docs.map(({ _id, auditId: _a, ...rest }) => ({ ...rest, id: _id })),
    total,
    matching,
    page: current,
    pageCount,
  };
}

/** Every day with events and every floor, for the filter dropdowns. */
export async function accessLogFacets(auditId: string) {
  const { accessEvents } = await collections();
  const [days, floors] = await Promise.all([
    accessEvents
      .aggregate<{ _id: string }>([{ $match: { auditId } }, { $group: { _id: { $substrBytes: ["$openTime", 0, 10] } } }])
      .toArray(),
    accessEvents.distinct("floor", { auditId }),
  ]);
  return {
    days: days.map((d) => d._id).sort(),
    floors: (floors as number[]).filter((n) => Number.isFinite(n)).sort((a, b) => a - b),
  };
}

/** All matching events for the CSV export, capped so one request can't run away. */
export async function exportAccessEvents(auditId: string, f: AccessLogFilters, sort: SortState, cap = 200_000) {
  const { accessEvents } = await collections();
  return accessEvents
    .find(accessLogQuery(auditId, f), { sort: sortSpec(sort), limit: cap })
    .collation({ locale: "en", numericOrdering: true })
    .map(({ _id, auditId: _a, ...rest }) => ({ ...rest, id: _id }));
}
