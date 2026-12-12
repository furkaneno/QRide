import type { QrRecord } from "@/types";

/** Stable 1-based running number: oldest QR = 1. Ties (a whole batch shares one timestamp) are broken by token. */
export function withSequence(records: QrRecord[]): { r: QrRecord; no: number }[] {
  const ms = (r: QrRecord) => (r.createdAt ? r.createdAt.toDate().getTime() : 0);
  return [...records].sort((a, b) => ms(a) - ms(b) || (a.token < b.token ? -1 : a.token > b.token ? 1 : 0)).map((r, i) => ({ r, no: i + 1 }));
}

export type RangeParse =
  | { ok: true; from: number; to: number; count: number; toLast: boolean; clamped: boolean }
  | { ok: false; error: string };

/**
 * Start (required) and end (optional; empty / "last" / "son" = to the last QR) as typed by the admin.
 * An end above the last number is clamped to the last number.
 */
export function parseRange(startRaw: string, endRaw: string, total: number): RangeParse {
  const s = startRaw.trim();
  const e = endRaw.trim();
  if (total < 1) return { ok: false, error: "There are no QR codes yet." };
  if (s === "") return { ok: false, error: "Enter a start number." };
  if (!/^\d+$/.test(s)) return { ok: false, error: "Start no. must be a whole number, 1 or higher." };
  const from = Number(s);
  if (from < 1) return { ok: false, error: "Start no. must be 1 or higher." };
  if (from > total) return { ok: false, error: `Start no. ${from} is beyond the last number (${total}).` };
  let to = total;
  let toLast = true;
  let clamped = false;
  if (e !== "" && !/^(last|son|to last)$/i.test(e)) {
    if (!/^\d+$/.test(e)) return { ok: false, error: "End no. must be a whole number, or empty for “to last”." };
    to = Number(e);
    toLast = false;
    if (to < from) return { ok: false, error: "End no. must be the same as or higher than the start no." };
    if (to > total) { to = total; clamped = true; }
  }
  return { ok: true, from, to, count: to - from + 1, toLast, clamped };
}

export const rangeLabel = (r: { from: number; to: number; toLast: boolean }) => `${r.from} – ${r.toLast ? "Last" : r.to}`;
