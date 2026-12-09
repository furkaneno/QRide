import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export function downloadBlob(filename: string, content: string | Blob, type = "text/plain") {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadDataUrl(filename: string, dataUrl: string) {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

/**
 * CSV that opens in separate columns in Excel regardless of locale: UTF-8 BOM (added by downloadCsv), ";" separator,
 * and a leading "sep=;" hint line that Excel obeys even when its list separator is ",".
 */
export function toCsv(rows: (string | number | null | undefined)[][], opts: { excel?: boolean } = {}) {
  const sep = opts.excel ? ";" : ",";
  const esc = (v: string | number | null | undefined) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula injection
    if (/^\d+(\.\d+)?e[+-]?\d+$/i.test(s)) return `="${s}"`; // keep tokens like 23E456789 from becoming numbers
    return `"${s.replace(/"/g, '""')}"`;
  };
  const body = rows.map((r) => r.map(esc).join(sep)).join("\r\n");
  return opts.excel ? `sep=${sep}\r\n${body}` : body;
}

export function downloadXlsx(filename: string, rows: (string | number | null | undefined)[][], buildXlsx: (r: typeof rows) => Uint8Array) {
  downloadBlob(filename, new Blob([buildXlsx(rows) as BlobPart], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  downloadBlob(filename, new Blob(["\uFEFF", toCsv(rows, { excel: true })], { type: "text/csv;charset=utf-8" }));
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export const qrUrl = (token: string) => {
  const base = process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}/q/${token}`;
};

export const activateUrl = (token: string) => qrUrl(token).replace(/\/q\/([^/]+)$/, "/activate/$1");

/** The base address every printed QR will contain. */
export const siteBase = () => qrUrl("X").replace(/\/q\/X$/, "");

/**
 * Printed QR codes can never be edited, so refuse to trust an address that cannot work for customers:
 * "localhost" (only your own computer) or plain http.
 */
export function siteUrlProblem(base: string): "localhost" | "insecure" | null {
  try {
    const u = new URL(base);
    if (/^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0|\[::1\])/.test(u.hostname) || u.hostname.endsWith(".local")) return "localhost";
    return u.protocol === "https:" ? null : "insecure";
  } catch {
    return "localhost";
  }
}
