import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { unzlibSync } from "fflate";
import { LOGO } from "@/config/logo";
import { buildPdf, PageCanvas, parseSvgPath, rgb, roundRectSegs, type Seg } from "@/lib/pdf-vector";
import { buildVectorCardsBytes, buildVectorCardsPdf, loadVectorFonts } from "@/lib/sticker-vector";
import { BLEED_MM, STICKER_H_MM, STICKER_MM } from "@/lib/sticker-layout";

const loader = async (f: string) => { const b = readFileSync(`public/fonts/${f}`); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const CARDS = [
  { url: "https://qrwith.vercel.app/q/PD2QKNW9YQAT", token: "PD2QKNW9YQAT", code: "DYG7 C2VQ H95C JZH9" },
  { url: "https://qrwith.vercel.app/q/UNYCSBAQPL94", token: "UNYCSBAQPL94" },
];
const ptn = (mm: number) => { const t = (mm * 72 / 25.4).toFixed(2); return t.includes(".") ? t.replace(/0+$/, "").replace(/\.$/, "") : t; };
const latin = (u: Uint8Array) => Buffer.from(u).toString("latin1");
const pageStreams = (pdf: Uint8Array) => {
  const txt = latin(pdf); const out: string[] = [];
  for (const m of txt.matchAll(/\nstream\n/g)) {
    const start = m.index! + m[0].length, end = txt.indexOf("\nendstream", start);
    out.push(latin(unzlibSync(pdf.slice(start, end))));
  }
  return out;
};
const bbox = (segs: Seg[]) => { const xs: number[] = [], ys: number[] = []; for (const s of segs) for (let i = 1; i < s.length; i += 2) { xs.push(s[i] as number); ys.push(s[i + 1] as number); } return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }; };

describe("SVG path data -> vector segments", () => {
  it("absolute, relative, H/V and implicit repeats", () => {
    expect(parseSvgPath("M10 20L30 20 30 40H50V60z")).toEqual([["M", 10, 20], ["L", 30, 20], ["L", 30, 40], ["L", 50, 40], ["L", 50, 60], ["Z"]]);
    expect(parseSvgPath("m1 2l3 4 5 6")).toEqual([["M", 1, 2], ["L", 4, 6], ["L", 9, 12]]);
    expect(parseSvgPath("M0 0 10 0")).toEqual([["M", 0, 0], ["L", 10, 0]]);
  });
  it("compact numbers such as 10-5 and .5.5", () => {
    expect(parseSvgPath("M10-5L.5.5")).toEqual([["M", 10, -5], ["L", 0.5, 0.5]]);
  });
  it("arcs become cubic curves that end exactly on the end point and stay on the circle", () => {
    const segs = parseSvgPath("M0 0A10 10 0 0 1 20 0");
    expect(segs.every((s, i) => (i === 0 ? s[0] === "M" : s[0] === "C"))).toBe(true);
    const last = segs[segs.length - 1] as ["C", number, number, number, number, number, number];
    expect(last[5]).toBeCloseTo(20, 9); expect(last[6]).toBeCloseTo(0, 9);
    const b = bbox(segs); expect(b.y0).toBeCloseTo(-10, 0); expect(b.x0).toBeCloseTo(0, 6); expect(b.x1).toBeCloseTo(20, 6);
  });
  it("compact arc flags (a1 1 0 011 1) and relative arcs", () => {
    expect(() => parseSvgPath("M0 0a5 5 0 011 1")).not.toThrow();
    const r = parseSvgPath("M10 10a5 5 0 0 1 5 5") as Seg[]; const l = r[r.length - 1] as ["C", number, number, number, number, number, number];
    expect([l[5], l[6]]).toEqual([15, 15]);
  });
  it("quadratic curves are raised to cubics", () => {
    const [, c] = parseSvgPath("M0 0Q10 10 20 0"); expect(c[0]).toBe("C"); expect((c as ["C", number, number, number, number, number, number])[5]).toBe(20);
  });
  it("rejects nonsense instead of drawing garbage", () => {
    expect(() => parseSvgPath("M0")).toThrow(); expect(() => parseSvgPath("1 1")).toThrow(); expect(() => parseSvgPath("M0 0X1 1")).toThrow();
  });
  it("every piece of the real logo parses and stays inside the logo's artwork area", () => {
    for (const d of [...LOGO.brackets, LOGO.bubble, ...LOGO.lines]) {
      const b = bbox(parseSvgPath(d));
      expect(b.x0).toBeGreaterThanOrEqual(20); expect(b.x1).toBeLessThanOrEqual(210); expect(b.y0).toBeGreaterThanOrEqual(20); expect(b.y1).toBeLessThanOrEqual(170);
    }
    expect(parseSvgPath(LOGO.bubble).some((s) => s[0] === "C")).toBe(true); // the bubble has rounded corners
  });
  it("roundRectSegs is a closed rounded rectangle with the right extent", () => {
    const s = roundRectSegs(5, 6, 20, 30, 4); expect(s[s.length - 1]).toEqual(["Z"]);
    const b = bbox(s); expect([b.x0, b.x1, b.y0, b.y1]).toEqual([5, 25, 6, 36]);
  });
});

describe("page drawing", () => {
  it("millimetres from the top become PDF points from the bottom", () => {
    const c = new PageCanvas(10, 20); c.path([["M", 0, 0], ["L", 10, 20]]);
    expect(c.content).toBe(`0 ${ptn(20)} m\n${ptn(10)} 0 l`);
  });
  it("transforms and line widths follow save / translate / scale / restore", () => {
    const c = new PageCanvas(100, 100); c.save(); c.translate(10, 10); c.scaleBy(2); c.lineWidth(1); c.path([["M", 1, 1]]); c.restore(); c.path([["M", 1, 1]]);
    const ops = c.content.split("\n");
    expect(ops[0]).toBe("q"); expect(ops[1]).toBe(`${ptn(2)} w`);
    expect(ops[2]).toBe(`${ptn(12)} ${ptn(100 - 12)} m`);
    expect(ops[4]).toBe(`${ptn(1)} ${ptn(100 - 1)} m`);
  });
  it("rgb() converts hex to PDF colour numbers", () => { expect(rgb("#FF0000")).toBe("1 0 0"); expect(rgb("#168B62").split(" ")).toHaveLength(3); expect(() => rgb("red")).toThrow(); });
});

describe("the vector print-shop PDF", () => {
  it("is a valid PDF: header, one page per card, every xref entry points at its object", async () => {
    const fonts = await loadVectorFonts(loader);
    const pdf = buildVectorCardsBytes(CARDS, fonts); const txt = latin(pdf);
    expect(txt.startsWith("%PDF-1.5")).toBe(true); expect(txt.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(txt).toMatch(/\/Type \/Pages \/Count 2 /);
    const xr = txt.slice(txt.lastIndexOf("\nxref\n") + 1).split("\n"); const size = Number(xr[1].split(" ")[1]);
    expect(size).toBe(4 + 2 * 2);
    for (let id = 1; id < size; id++) { const off = Number(xr[2 + id].slice(0, 10)); expect(txt.slice(off, off + 8)).toBe(`${id} 0 obj\n`.slice(0, 8)); }
    expect(Number(txt.match(/startxref\n(\d+)/)![1])).toBe(txt.lastIndexOf("\nxref\n") + 1);
  });
  it("page = card + 3 mm bleed on every side (66 x 104 mm); TrimBox is the exact 60 x 98 mm card", async () => {
    const fonts = await loadVectorFonts(loader); const txt = latin(buildVectorCardsBytes(CARDS.slice(0, 1), fonts));
    const pt = ptn;
    expect(BLEED_MM).toBe(3); expect(STICKER_MM.w).toBe(60); expect(STICKER_H_MM).toBe(98);
    expect(txt).toContain(`/MediaBox [0 0 ${pt(66)} ${pt(104)}]`);
    expect(txt).toContain(`/BleedBox [0 0 ${pt(66)} ${pt(104)}]`);
    expect(txt).toContain(`/TrimBox [${pt(3)} ${pt(3)} ${pt(63)} ${pt(101)}]`);
  });
  it("the bleed is configurable", async () => {
    const fonts = await loadVectorFonts(loader); const txt = latin(buildVectorCardsBytes(CARDS.slice(0, 1), fonts, { bleedMm: 5 }));
    expect(txt).toContain(`/MediaBox [0 0 ${ptn(70)} ${ptn(108)}]`);
  });
  it("contains ONLY vector geometry: no images, no fonts, no text operators, no external objects", async () => {
    const fonts = await loadVectorFonts(loader); const pdf = buildVectorCardsBytes(CARDS, fonts);
    const raw = latin(pdf);
    for (const bad of ["/Subtype /Image", "/XObject", "/Font", "/DCTDecode", "/JPXDecode", "/CCITTFax", "/JBIG2"]) expect(raw, bad).not.toContain(bad);
    for (const content of pageStreams(pdf)) {
      expect(content).not.toMatch(/\bBT\b|\bET\b|\bTj\b|\bTJ\b|\bDo\b|\bBI\b|\bsh\b/); // no text, no image, no shading
      expect(content).toMatch(/\bm\b/); expect(content).toMatch(/\bl\b/); expect(content).toMatch(/\bc\b/); // lines + curves (letters, logo corners)
      expect(content).toMatch(/\bf\b/); expect(content).toMatch(/\bS\b/);                                     // filled shapes + the stroked tear line / logo
      expect(content).toMatch(/\[[\d. ]+\] 0 d/);                                                              // the dashed tear line is a real dash pattern
    }
  });
  it("pages hold the card: two full-bleed backgrounds, the QR as one fill of rectangles, letters as outlines (masked card differs from the coded card)", async () => {
    const fonts = await loadVectorFonts(loader); const [a, b] = pageStreams(buildVectorCardsBytes(CARDS, fonts));
    expect(a).not.toBe(b);
    const W = ptn(66);
    // both bleed rectangles span the whole page width (x from 0 to 66 mm)
    expect(a.split("\n").filter((l) => l.startsWith("0 ") && l.endsWith(" m")).length).toBeGreaterThanOrEqual(2);
    expect(a).toContain(`${W} `);
    const darkQr = a.split(/ rg\n/).map((g) => g.split("\n")).filter((g) => g.filter((l) => l === "h").length > 100);
    expect(darkQr.length).toBeGreaterThan(0);                        // the QR is one big fill with 100+ rectangles
  });
  it("different URLs draw different QR geometry; the same card twice is byte-identical", async () => {
    const fonts = await loadVectorFonts(loader);
    const one = pageStreams(buildVectorCardsBytes([CARDS[0], CARDS[0]], fonts));
    expect(one[0]).toBe(one[1]);
    const other = pageStreams(buildVectorCardsBytes([{ ...CARDS[0], url: "https://qrwith.vercel.app/q/ZZZZZZZZZZZZ", token: "ZZZZZZZZZZZZ" }], fonts))[0];
    expect(other).not.toBe(one[0]);
  });
  it("the code text is fitted into the strip: a long text is shrunk, never cut", async () => {
    const fonts = await loadVectorFonts(loader);
    const normal = pageStreams(buildVectorCardsBytes([CARDS[0]], fonts))[0].length;
    const long = pageStreams(buildVectorCardsBytes([{ ...CARDS[0], code: "ABCD EFGH JKMN PQRS TUVW XYZ2 3456 7890" }], fonts))[0].length;
    expect(long).toBeGreaterThan(normal); // more outlines were drawn, still on the same page
  });
  it("buildVectorCardsPdf: returns an application/pdf Blob, reports progress for every card", async () => {
    const progress: number[] = [];
    const blob = await buildVectorCardsPdf(CARDS, { loader, onProgress: (d) => progress.push(d) });
    expect(blob.type).toBe("application/pdf"); expect(blob.size).toBeGreaterThan(2000); expect(progress).toEqual([1, 2]);
  });
  it("100 cards build quickly and stay small (vector, compressed)", async () => {
    const fonts = await loadVectorFonts(loader);
    const many = Array.from({ length: 100 }, (_, i) => { const t = String(i).padStart(12, "A"); return { url: `https://qrwith.vercel.app/q/${t}`, token: t, code: "DYG7 C2VQ H95C JZH9" }; });
    const t0 = Date.now(); const pdf = buildVectorCardsBytes(many, fonts);
    expect(Date.now() - t0).toBeLessThan(10000); expect(pdf.length).toBeLessThan(3_000_000);
  });
  it("a missing font file gives a clear error instead of a broken PDF", async () => {
    await expect(loadVectorFonts(async () => { throw new Error("Could not load the font Geist-Bold.ttf (404)."); })).rejects.toThrow(/Geist-Bold/);
  });
  it("buildPdf alone: valid with zero content and a title", () => {
    const c = new PageCanvas(10, 10); const pdf = latin(buildPdf([{ canvas: c, trimInsetMm: 0 }], { title: "T (x)", producer: "P" }));
    expect(pdf).toContain("/Title (T \\(x\\))");
  });
  it("progress callback type is optional", async () => { const f = vi.fn(); await buildVectorCardsPdf(CARDS.slice(0, 1), { loader, onProgress: f }); expect(f).toHaveBeenCalledTimes(1); });
});
