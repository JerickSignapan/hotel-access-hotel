import * as XLSX from "xlsx";

/** A data row keyed by the header text found in the file. */
export type SheetRow = Record<string, unknown> & { __row: number };

export interface SheetTable {
  sheetName: string;
  /** Header cells exactly as in the file (trimmed). */
  headers: string[];
  /** 1-based row number of the header in the sheet. */
  headerRow: number;
  rows: SheetRow[];
  /** Text of a "Filters: …" footer row, when the export printed one (Cloudbeds does). */
  filters: string | null;
}

export const MAX_ROWS = 200_000;

const norm = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Read the first sheet whose header row best matches `expected`. Handles
 * title/preamble rows above the header and footer rows (e.g. "Filters").
 */
export function readTable(data: ArrayBuffer | Uint8Array, expected: string[], minMatches: number): SheetTable {
  // sheetStubs keeps formula cells that have no cached value (see fillHyperlinkFormulas).
  const wb = XLSX.read(data, { type: "array", cellDates: true, dense: true, sheetStubs: true, cellFormula: true });
  const wanted = new Set(expected.map(norm));

  let best: { sheetName: string; grid: unknown[][]; index: number; score: number } | null = null;
  for (const sheetName of wb.SheetNames) {
    fillHyperlinkFormulas(wb.Sheets[sheetName]);
    const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheetName], {
      header: 1,
      raw: true,
      defval: null,
      blankrows: false,
    });
    for (let i = 0; i < Math.min(grid.length, 40); i++) {
      const score = (grid[i] ?? []).filter((c) => wanted.has(norm(c))).length;
      if (!best || score > best.score) best = { sheetName, grid, index: i, score };
    }
  }

  if (!best || best.score < minMatches) throw new HeaderNotFound("Couldn't find the expected columns.");

  const headers = (best.grid[best.index] ?? []).map((c) => String(c ?? "").replace(/\s+/g, " ").trim());
  const body = best.grid.slice(best.index + 1);
  if (body.length > MAX_ROWS) {
    throw new ImportError(`The file has ${body.length.toLocaleString()} rows; the limit is ${MAX_ROWS.toLocaleString()}.`);
  }

  const rows: SheetRow[] = [];
  let ended = false;
  let filters: string | null = null;
  body.forEach((cells, i) => {
    if (ended) return;
    const first = cells.find((c) => c !== null && String(c).trim() !== "");
    // Report footers ("Filters: …", "Total") mark the end of the data.
    if (typeof first === "string" && /^(filters?|grand total|totals?)\b/i.test(first.trim())) {
      ended = true;
      if (/^filters?\b/i.test(first.trim())) {
        filters = cells
          .filter((c) => c !== null && String(c).trim() !== "")
          .map((c) => String(c).trim())
          .slice(1)
          .join(" ")
          .slice(0, 1000) || null;
      }
      return;
    }
    const filled = cells.filter((c) => c !== null && String(c).trim() !== "").length;
    if (filled < 2) return; // blank and one-cell lines
    const row: SheetRow = { __row: best!.index + i + 2 };
    headers.forEach((h, ci) => {
      if (h) row[h] = cells[ci] ?? null;
    });
    rows.push(row);
  });

  return { sheetName: best.sheetName, headers: headers.filter(Boolean), headerRow: best.index + 1, rows, filters };
}

/**
 * Some PMS exports (Cloudbeds) write cells as =HYPERLINK("url", "label") with
 * no cached result. Excel recalculates and shows the label, but a parser only
 * sees an empty value — so take the label from the formula itself.
 */
function fillHyperlinkFormulas(ws: XLSX.WorkSheet) {
  const apply = (c: XLSX.CellObject | undefined) => {
    if (!c?.f) return;
    const empty = c.t === "z" || c.v === undefined || c.v === null || String(c.v) === "";
    if (!empty) return;
    const m = /^\s*HYPERLINK\(\s*"(?:[^"]|"")*"\s*,\s*"((?:[^"]|"")*)"\s*\)\s*$/i.exec(c.f);
    if (!m) return;
    c.t = "s";
    c.v = m[1].replace(/""/g, '"');
    delete c.w;
  };
  const dense = (ws as { "!data"?: (XLSX.CellObject | undefined)[][] })["!data"];
  if (dense) {
    dense.forEach((row) => row?.forEach(apply));
  } else {
    Object.keys(ws).forEach((k) => k[0] !== "!" && apply(ws[k] as XLSX.CellObject));
  }
}

export class ImportError extends Error {}

/** The file opened, but no row looks like this report's header. */
export class HeaderNotFound extends ImportError {}

/** Case/space-insensitive lookup of a column value. */
export function cell(row: SheetRow, column: string): unknown {
  if (column in row) return row[column];
  const key = Object.keys(row).find((k) => norm(k) === norm(column));
  return key ? row[key] : null;
}

export function text(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : String(value);
  return String(value).replace(/\s+/g, " ").trim();
}

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Parse a date/time cell into local wall-clock "YYYY-MM-DDTHH:mm:ss".
 * Accepts Date cells and the text formats seen in hotel exports:
 * "2026-08-23 00:52:34", "12/03/2026 23:56", "12/3/2026 11:56 PM", "03-Dec-2026".
 */
export function parseDateTime(
  value: unknown,
  /** Slash dates are day-first ("04/12/2026" = 4 Dec), as some exports write them. */
  opts: { dayFirst?: boolean } = {}
): { iso: string; format: string } | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const d = value;
    return {
      iso: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
      format: "Excel date",
    };
  }
  const s = text(value);
  if (!s) return null;

  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m) {
    const [, y, mo, d, h = "0", mi = "0", se = "0"] = m;
    return build(+y, +mo, +d, +h, +mi, +se, m[4] ? "YYYY-MM-DD hh:mm:ss" : "YYYY-MM-DD");
  }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i.exec(s);
  if (m) {
    const [, a, b, y, h = "0", mi = "0", se = "0", ap] = m;
    const [mo, d] = opts.dayFirst ? [b, a] : [a, b];
    let hour = +h;
    if (ap) hour = (hour % 12) + (ap.toUpperCase() === "PM" ? 12 : 0);
    const shape = opts.dayFirst ? "DD/MM/YYYY" : "MM/DD/YYYY";
    return build(+y, +mo, +d, hour, +mi, +se, m[4] ? `${shape} hh:mm` : shape);
  }
  m = /^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    if (mo > 0) return build(+m[3], mo, +m[1], 0, 0, 0, "DD-MMM-YYYY");
  }
  return null;
}

function build(y: number, mo: number, d: number, h: number, mi: number, s: number, format: string) {
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, s));
  const valid =
    dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d && h < 24 && mi < 60 && s < 60;
  if (!valid || y < 2000 || y > 2100) return null;
  return { iso: `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(s)}`, format };
}

/**
 * Whether slash dates in these values are day-first: true when some first part is over 12
 * and no second part is (e.g. "25/12/2026"); US month-first otherwise.
 */
export function slashDatesDayFirst(values: unknown[]) {
  let first = 0;
  let second = 0;
  for (const v of values) {
    const m = /^(\d{1,2})\/(\d{1,2})\/\d{4}/.exec(text(v));
    if (!m) continue;
    if (+m[1] > 12) first++;
    if (+m[2] > 12) second++;
  }
  return first > 0 && second === 0;
}

/** Most common value, for reporting the dominant date format. */
export function mostCommon(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
