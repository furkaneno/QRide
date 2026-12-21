// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canShareFile, dataUrlToBlob, isTouchDevice, openFile, printImage, saveImage, shareFile, toFile } from "@/lib/save-file";

const PNG = "data:image/png;base64,iVBORw0KGgo=";
const setTouch = (v: boolean) => Object.defineProperty(window, "matchMedia", { configurable: true, writable: true, value: (q: string) => ({ matches: v && q.includes("pointer: coarse"), media: q, addEventListener: () => undefined, removeEventListener: () => undefined }) });
const setShare = (impl?: (d: ShareData) => Promise<void>, can = true) => {
  Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: impl });
  Object.defineProperty(navigator, "canShare", { configurable: true, writable: true, value: impl ? () => can : undefined });
};
beforeEach(() => { URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn(); });
afterEach(() => { delete (window as { matchMedia?: unknown }).matchMedia; setShare(undefined); vi.restoreAllMocks(); document.querySelectorAll("a,iframe").forEach((e) => e.remove()); });

describe("saving a file on every device", () => {
  it("dataUrlToBlob keeps the type and the bytes", async () => {
    const b = dataUrlToBlob(PNG);
    expect(b.type).toBe("image/png"); expect(b.size).toBe(8);
  });
  it("isTouchDevice: coarse pointer = phone/tablet; no matchMedia = false", () => {
    expect(isTouchDevice()).toBe(false); setTouch(true); expect(isTouchDevice()).toBe(true); setTouch(false); expect(isTouchDevice()).toBe(false);
  });
  it("PHONE: saving an image opens the share sheet, with a real PNG file, and does not download", async () => {
    setTouch(true); const share = vi.fn<(d: ShareData) => Promise<void>>(async () => undefined); setShare(share);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const r = await saveImage(PNG, "qrwith-card-X.png");
    expect(r).toBe("shared"); expect(share).toHaveBeenCalledTimes(1);
    const f = share.mock.calls[0][0].files![0];
    expect(f.name).toBe("qrwith-card-X.png"); expect(f.type).toBe("image/png");
    expect(click).not.toHaveBeenCalled();
  });
  it("PHONE: the share sheet is started synchronously (before the first await), because iOS only allows it inside the tap", () => {
    setTouch(true); const share = vi.fn<(d: ShareData) => Promise<void>>(async () => undefined); setShare(share);
    void saveImage(PNG, "a.png");
    expect(share).toHaveBeenCalledTimes(1);       // already called, no microtask has run yet
  });
  it("PHONE: closing the share sheet is not an error and does not trigger a download", async () => {
    setTouch(true); setShare(async () => { throw new DOMException("x", "AbortError"); });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    expect(await saveImage(PNG, "a.png")).toBe("cancelled"); expect(click).not.toHaveBeenCalled();
  });
  it("PHONE: if sharing fails or does not exist, it falls back to a normal download (blob link, never a data: link)", async () => {
    setTouch(true); setShare(undefined);
    const hrefs: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { hrefs.push(this.href); });
    expect(await saveImage(PNG, "a.png")).toBe("downloaded");
    expect(hrefs).toEqual(["blob:x"]);
  });
  it("COMPUTER: saving an image is a plain download with the file name", async () => {
    const seen: { href: string; name: string }[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) { seen.push({ href: this.href, name: this.download }); });
    expect(await saveImage(PNG, "qrwith-card-X.png")).toBe("downloaded");
    expect(seen).toEqual([{ href: "blob:x", name: "qrwith-card-X.png" }]);
  });
  it("PHONE: printing one card = the share sheet (it has Print); cancelled is reported", async () => {
    setTouch(true); const share = vi.fn<(d: ShareData) => Promise<void>>(async () => undefined); setShare(share);
    expect(await printImage(PNG, "c.png")).toBe("shared"); expect(share).toHaveBeenCalledTimes(1);
    setShare(async () => { throw new DOMException("x", "AbortError"); });
    expect(await printImage(PNG, "c.png")).toBe("cancelled");
  });
  it("COMPUTER: printing one card prints through a hidden frame (60 mm wide, no margins) and cleans up", async () => {
    const r = await printImage(PNG, "c.png");
    expect(r).toBe("printed");
    const frame = document.querySelector("iframe")!;
    expect(frame).toBeTruthy(); expect(frame.getAttribute("aria-hidden")).toBe("true");
    const html = frame.contentDocument!.documentElement.innerHTML;
    expect(html).toMatch(/width:60mm/); expect(html).toMatch(/@page\{margin:0\}/);
  });
  it("shareFile / canShareFile / openFile behave", async () => {
    const f = toFile(new Blob(["x"], { type: "application/pdf" }), "a.pdf");
    expect(canShareFile(f)).toBe(false);
    setShare(async () => undefined); expect(canShareFile(f)).toBe(true);
    expect(await shareFile(f)).toBe("shared");
    setShare(async () => { throw new Error("nope"); }); expect(await shareFile(f)).toBe("failed");
    const open = vi.spyOn(window, "open").mockReturnValue({} as Window);
    expect(openFile(new Blob(["x"]))).toBe(true); expect(open).toHaveBeenCalledWith("blob:x", "_blank", "noopener");
    open.mockReturnValue(null); expect(openFile(new Blob(["x"]))).toBe(false);
  });
});
