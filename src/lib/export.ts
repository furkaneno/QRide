import { format } from "date-fns";
import type { QrRecord } from "@/types";
import { qrUrl } from "./utils";

export const EXPORT_HEADER = ["token", "activation_code", "status", "url", "batch", "created", "activated"] as const;

const fmt = (ts: { toDate(): Date } | null | undefined) => (ts ? format(ts.toDate(), "yyyy-MM-dd HH:mm:ss") : "");

/** One row per QR. `codes` (token -> plain code) only exists right after generation; otherwise the column stays empty. */
export function inventoryRows(records: QrRecord[], codes: Record<string, string> = {}) {
  return [
    [...EXPORT_HEADER] as string[],
    ...records.map((r) => [r.token, codes[r.token] ?? "", r.status, qrUrl(r.token), r.batchId ?? "", fmt(r.createdAt), fmt(r.activatedAt)]),
  ];
}

export function generatedRows(items: { token: string; code: string }[], batchId: string, createdAt = new Date()) {
  return [
    [...EXPORT_HEADER] as string[],
    ...items.map((i) => [i.token, i.code, "unclaimed", qrUrl(i.token), batchId, format(createdAt, "yyyy-MM-dd HH:mm:ss"), ""]),
  ];
}
