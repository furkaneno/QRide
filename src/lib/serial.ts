import type { QrStatus } from "@/types";

/** Card serial number: the 12-character token as one block with a '#' prefix, e.g. #UNYCSBAQPL94. */
export const formatSerial = (token: string) => `#${token}`;

/** Search text -> comparable token text: '#', spaces, dashes and case are ignored. */
export const normalizeSerialQuery = (q: string) => q.toUpperCase().replace(/[^A-Z0-9]/g, "");

export const matchesSerial = (token: string, query: string) => {
  const n = normalizeSerialQuery(query);
  return n === "" || token.includes(n);
};

/** Search box: serial (with/without #) OR, for a plain number, the running number. */
export const matchesQuery = (token: string, no: number, query: string) => matchesSerial(token, query) || (/^\d{1,6}$/.test(query.trim()) && Number(query.trim()) === no);

export type DisplayStatus = "unclaimed" | "active" | "deactivated" | "suspended" | "code_revoked";

/** The status an admin sees. The stored status stays unclaimed|active|inactive|suspended; "revoked" is a flag on an unclaimed QR. */
export function displayStatus(r: { status: QrStatus; codeRevoked?: boolean; activationHash?: string | null }): DisplayStatus {
  if (r.status === "unclaimed") return r.codeRevoked === true || !r.activationHash ? "code_revoked" : "unclaimed";
  if (r.status === "inactive") return "deactivated";
  return r.status;
}
