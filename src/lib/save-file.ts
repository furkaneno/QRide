/**
 * Getting a file or an image out of the page, on every device.
 *
 * Why this exists: on an iPhone, (1) a download whose blob address is revoked right after the click is silently cancelled,
 * (2) `window.print()` only works straight inside a tap (not after the PDF has been built asynchronously), and (3) a `data:`
 * download opens a viewer with nothing to save. Phones therefore get the system share sheet (Save Image / Save to Files /
 * Print / AirDrop), which needs a tap that is still "fresh": single images are shared synchronously in the tap, big PDFs
 * are built first and then offered through a dialog whose buttons are real taps.
 */

/** A phone or tablet (touch is the main input). Desktop browsers, and test environments without matchMedia, are false. */
export function isTouchDevice(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [head, body = ""] = dataUrl.split(",");
  const mime = /data:([^;]+)/.exec(head)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export const toFile = (blob: Blob, name: string) => new File([blob], name, { type: blob.type });

/** Can this browser hand a file to the system share sheet? */
export function canShareFile(file: File): boolean {
  return typeof navigator !== "undefined" && typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}

/** Opens the share sheet. Resolves "shared", "cancelled" (the person closed it) or "failed" (use another way). */
export async function shareFile(file: File, title?: string): Promise<"shared" | "cancelled" | "failed"> {
  try { await navigator.share({ files: [file], title: title ?? file.name }); return "shared"; }
  catch (e) { return e instanceof DOMException && e.name === "AbortError" ? "cancelled" : "failed"; }
}

/** Download through a real, attached link. The blob address stays alive for a minute: revoking it at once cancels iOS downloads. */
export function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.rel = "noopener"; a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60_000);
}

/** Open a blob in a new tab (a PDF opens in the phone's viewer, which has Share / Print). Call straight inside a tap. */
export function openFile(blob: Blob): boolean {
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
  return !!w;
}

/**
 * Save ONE image (a card). Must be called synchronously inside a tap. Phones: share sheet (Save Image / Print ...);
 * everything else, or if sharing is impossible: a normal download.
 */
export async function saveImage(dataUrl: string, filename: string): Promise<"shared" | "cancelled" | "downloaded"> {
  const blob = dataUrlToBlob(dataUrl);
  const file = toFile(blob, filename);
  if (isTouchDevice() && canShareFile(file)) {
    const r = await shareFile(file);          // started in the same tap: the gesture is still fresh
    if (r !== "failed") return r;
  }
  downloadFile(blob, filename);
  return "downloaded";
}

/** Print ONE image. Phones: the share sheet (it has Print). Computers: the browser's print dialog through a hidden frame. */
export async function printImage(dataUrl: string, filename = "card.png"): Promise<"shared" | "cancelled" | "printed" | "downloaded"> {
  const blob = dataUrlToBlob(dataUrl);
  const file = toFile(blob, filename);
  if (isTouchDevice()) {
    if (canShareFile(file)) { const r = await shareFile(file); if (r !== "failed") return r; }
    downloadFile(blob, filename);
    return "downloaded";
  }
  const url = URL.createObjectURL(blob);
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  if (!doc) { frame.remove(); downloadFile(blob, filename); return "downloaded"; }
  doc.open();
  doc.write(`<!doctype html><title>QRwith</title><style>@page{margin:0}html,body{margin:0}img{display:block;width:60mm}</style><img alt="">`);
  doc.close();
  const img = doc.querySelector("img")!;
  const go = () => { frame.contentWindow?.focus(); frame.contentWindow?.print(); setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60_000); };
  img.onload = go; img.src = url;
  return "printed";
}
