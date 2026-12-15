import type { QrRecord } from "@/types";

/** Which QRs go to the printer. "unclaimed" = not activated yet (what the print shop usually needs). */
export type PrintFilter = "unclaimed" | "activated" | "all";

/** The admin-only readable copy of a QR's code (collection adminCodes) as loaded by the page. */
export type CodeCopy = { code: string; hash: string };

/** A readable code is usable only when it belongs to the code the QR currently expects (never a stale or revoked one). */
export function usableCode(r: QrRecord, copy: CodeCopy | undefined): string | null {
  return copy && copy.hash === r.activationHash && !r.codeRevoked ? copy.code : null;
}

export interface PrintPlan {
  /** QRs that will be printed, in the given order. */
  included: QrRecord[];
  /** Included QRs skipped by the filter. */
  skipped: number;
  /** Included QRs per kind. */
  unclaimed: number;
  activated: number;
  /** token -> code that is printed as it is (readable copy exists). Nothing is changed for these. */
  existing: Map<string, string>;
  /** Unclaimed QRs without a usable readable copy (created before copies were kept, or revoked): they need a NEW code. */
  needNew: QrRecord[];
}

export function planPrint(pool: QrRecord[], filter: PrintFilter, copies: Map<string, CodeCopy>): PrintPlan {
  const isNot = (r: QrRecord) => r.status === "unclaimed";
  const included = pool.filter((r) => (filter === "all" ? true : filter === "unclaimed" ? isNot(r) : !isNot(r)));
  const existing = new Map<string, string>();
  const needNew: QrRecord[] = [];
  for (const r of included) {
    const code = usableCode(r, copies.get(r.token));
    if (code) existing.set(r.token, code);
    else if (isNot(r)) needNew.push(r);
  }
  const unclaimed = included.filter(isNot).length;
  return { included, skipped: pool.length - included.length, unclaimed, activated: included.length - unclaimed, existing, needNew };
}
