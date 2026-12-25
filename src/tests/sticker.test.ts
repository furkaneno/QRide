import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderSticker, STICKER_MM, stickerHeightMm } from "@/lib/sticker";

/** Minimal recording canvas: enough to check WHAT is drawn and WHERE without a real canvas. */
function installFakeCanvas() {
  const texts: { text: string; x: number; y: number }[] = [];
  const rects: { x: number; y: number; w: number; h: number; fill: string }[] = [];
  const size = { w: 0, h: 0 };
  let fill = "";
  const noop = () => undefined;
  const ctx = new Proxy({ measureText: (t: string) => ({ width: t.length * 6 }), fillText: (text: string, x: number, y: number) => texts.push({ text, x, y }),
    fillRect: (x: number, y: number, w: number, h: number) => rects.push({ x, y, w, h, fill }),
    arcTo: noop, set fillStyle(v: string) { fill = v; } } as Record<string, unknown>, {
    get: (t, k) => (k in t ? t[k as string] : noop),
    set: (t, k, v) => { if (k === "fillStyle") fill = v as string; (t as Record<string, unknown>)[k as string] = v; return true; },
  });
  (globalThis as { Path2D?: unknown }).Path2D = class { constructor(_d?: string) { void _d; } };
  (globalThis as { document?: unknown }).document = { createElement: () => ({ set width(v: number) { size.w = v; }, get width() { return size.w; }, set height(v: number) { size.h = v; }, get height() { return size.h; }, getContext: () => ctx, toDataURL: () => "data:image/png;base64,AAAA" }) };
  return { texts, rects, size };
}

let rec: ReturnType<typeof installFakeCanvas>;
beforeEach(() => { rec = installFakeCanvas(); });
afterEach(() => { delete (globalThis as { document?: unknown }).document; delete (globalThis as { Path2D?: unknown }).Path2D; });

const URL_ = "https://example.com/q/PD2QKNW9YQAT";

describe("sticker card", () => {
  it("physical size: 60 x 98 mm (both the dark part and the tear-off strip are 5 mm taller than before)", () => {
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT" }, 10);
    expect(STICKER_MM.w).toBe(60); expect(stickerHeightMm()).toBe(98);
    expect(STICKER_MM.top).toBe(74.5); expect(STICKER_MM.strip).toBe(23.5);
    expect(rec.size.w).toBe(600); expect(rec.size.h).toBe(980);
  });
  it("says 'Ulaşmak için kodu tarayın' and 'QRwith' (never the old texts)", () => {
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT", code: "DYG7 C2VQ H95C JZH9" }, 10);
    const all = rec.texts.map((t) => t.text);
    expect(all).toContain("Ulaşmak için kodu tarayın");
    expect(all).toContain("QRwith");
    expect(all.join("|")).not.toMatch(/QRide|Sahibine ulaşmak için tara/);
  });
  it("logo + name sit in the horizontal middle, above the caption", () => {
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT" }, 10);
    const name = rec.texts.find((t) => t.text === "QRwith")!, caption = rec.texts.find((t) => t.text === "Ulaşmak için kodu tarayın")!;
    const nameW = "QRwith".length * 6, logo = 74, gap = 22; // fake text metrics, logo 7.4 mm, gap 2.2 mm at 10 px/mm
    const groupLeft = (600 - (logo + gap + nameW)) / 2;
    expect(name.x).toBeCloseTo(groupLeft + logo + gap, 0);
    expect(groupLeft).toBeGreaterThan(0); expect(groupLeft + logo + gap + nameW).toBeLessThan(600);
    expect(Math.abs(groupLeft + (logo + gap + nameW) / 2 - 300)).toBeLessThan(1); // centred
    expect(name.y).toBeLessThan(caption.y);
    expect(caption.x).toBe(300);
  });
  it("the QR is bigger: the white card is 46 mm of the 60 mm width (it was 40 mm)", () => {
    // roundRect uses arcTo + closePath, so measure through the QR modules: they must span far more than the old 33.6 mm area
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT" }, 10);
    const modules = rec.rects.filter((r) => r.fill === "#123C32" && r.w < 40 && r.w > 5 && r.w === r.h);
    expect(modules.length).toBeGreaterThan(100);
    const minX = Math.min(...modules.map((m) => m.x)), maxX = Math.max(...modules.map((m) => m.x + m.w));
    expect((maxX - minX) / 10).toBeGreaterThan(38); // mm of actual QR modules (old layout: about 31 mm)
    expect(minX / 10).toBeGreaterThan(5); expect(maxX / 10).toBeLessThan(55);
  });
  it("the tear-off line sits well BELOW the #serial, so tearing the strip off never damages the serial", () => {
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT", code: "DYG7 C2VQ H95C JZH9" }, 10);
    const serial = rec.texts.find((t) => t.text.startsWith("#"))!;
    expect(STICKER_MM.top).toBeGreaterThanOrEqual(74);
    expect(STICKER_MM.top - serial.y / 10).toBeGreaterThanOrEqual(8);          // 8+ mm of dark green between the serial and the line
    expect(STICKER_MM.top + STICKER_MM.strip).toBe(98);
    for (const t of ["AKTİVASYON KODU", "DYG7 C2VQ H95C JZH9", "Bu kısmı aktif ettikten sonra koparıp atınız"]) {
      const y = rec.texts.find((x) => x.text === t)!.y / 10;
      expect(y).toBeGreaterThan(STICKER_MM.top + 5); expect(y).toBeLessThan(98 - 2);   // everything in the strip stays inside it
    }
  });
  it("prints the real activation code in the strip when given, a masked placeholder otherwise", () => {
    renderSticker({ url: URL_, token: "PD2QKNW9YQAT", code: "DYG7 C2VQ H95C JZH9" }, 10);
    expect(rec.texts.map((t) => t.text)).toContain("DYG7 C2VQ H95C JZH9");
    const r2 = installFakeCanvas(); renderSticker({ url: URL_, token: "PD2QKNW9YQAT" }, 10);
    expect(r2.texts.map((t) => t.text)).toContain("•••• •••• •••• ••••");
    expect(r2.texts.map((t) => t.text)).toContain("AKTİVASYON KODU");
  });
});
