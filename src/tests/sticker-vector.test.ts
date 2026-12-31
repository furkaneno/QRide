import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { unzlibSync } from "fflate";
import { LOGO } from "@/config/logo";
import { buildPdf, PageCanvas, parseSvgPath, rgb, roundRectSegs, type Seg } from "@/lib/pdf-vector";
import { buildVectorSheetBytes, buildVectorSheetPdf, loadVectorFonts } from "@/lib/sticker-vector";
import { SHEET, SHEET_PER_PAGE, STICKER_H_MM, STICKER_MM, sheetCell } from "@/lib/sticker-layout";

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

const many = (n: number, withCode = true) => Array.from({ length: n }, (_, i) => { const t = String(i).padStart(12, "A"); return { url: `https://qrwith.vercel.app/q/${t}`, token: t, ...(withCode ? { code: "DYG7 C2VQ H95C JZH9" } : {}) }; });
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe("the vector print-shop PDF (A4 sheets, 3 x 4 = 12 cards)", () => {
  it("is a valid PDF: header, 2 pages for 13 cards, every xref entry points at its object", async () => {
    const fonts = await loadVectorFonts(loader);
    const pdf = buildVectorSheetBytes(many(13), fonts, { cutLine: true }); const txt = latin(pdf);
    expect(txt.startsWith("%PDF-1.5")).toBe(true); expect(txt.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(txt).toMatch(/\/Type \/Pages \/Count 2 /);
    const xr = txt.slice(txt.lastIndexOf("\nxref\n") + 1).split("\n"); const size = Number(xr[1].split(" ")[1]);
    expect(size).toBe(4 + 1 + 2 * 2);                                   // catalog, pages, info, 1 layer, 2 x (page + content)
    for (let id = 1; id < size; id++) { const off = Number(xr[2 + id].slice(0, 10)); expect(txt.slice(off, off + 8)).toBe(`${id} 0 obj\n`.slice(0, 8)); }
    expect(Number(txt.match(/startxref\n(\d+)/)![1])).toBe(txt.lastIndexOf("\nxref\n") + 1);
  });
  it("pages are A4 (210 x 297 mm) and hold 12 cards each: 12 + 12 + 1 for 25 cards", async () => {
    const fonts = await loadVectorFonts(loader); const pdf = buildVectorSheetBytes(many(25), fonts, { cutLine: true }); const txt = latin(pdf);
    expect(count(txt, /\/Type \/Page /g)).toBe(3);
    expect(count(txt, new RegExp(`/MediaBox \\[0 0 ${ptn(210)} ${ptn(297)}\\]`, "g"))).toBe(3);
    const perPage = pageStreams(pdf).map((c) => count(c, /\/OC \/OC0 BDC/g));       // one die-cut block per card
    expect(perPage).toEqual([12, 12, 1]);
    expect(SHEET_PER_PAGE).toBe(12);
  });
  it("an empty list gives a valid empty document, exactly 12 cards give exactly one page", async () => {
    const fonts = await loadVectorFonts(loader);
    expect(count(latin(buildVectorSheetBytes([], fonts)), /\/Type \/Page /g)).toBe(0);
    expect(count(latin(buildVectorSheetBytes(many(12), fonts)), /\/Type \/Page /g)).toBe(1);
    expect(count(latin(buildVectorSheetBytes(many(13), fonts)), /\/Type \/Page /g)).toBe(2);
  });
  it("contains ONLY vector geometry: no images, no fonts, no text operators, no external objects", async () => {
    const fonts = await loadVectorFonts(loader); const pdf = buildVectorSheetBytes(many(12).concat(many(2, false)), fonts);
    const raw = latin(pdf);
    for (const bad of ["/Subtype /Image", "/XObject", "/Font", "/DCTDecode", "/JPXDecode", "/CCITTFax", "/JBIG2"]) expect(raw, bad).not.toContain(bad);
    for (const content of pageStreams(pdf)) {
      expect(content).not.toMatch(/\bBT\b|\bET\b|\bTj\b|\bTJ\b|\bDo\b|\bBI\b|\bsh\b/);
      expect(content).toMatch(/\bm\b/); expect(content).toMatch(/\bl\b/); expect(content).toMatch(/\bc\b/);
      expect(content).toMatch(/\bf\b/); expect(content).toMatch(/\bS\b/);
      expect(content).toMatch(/\[[\d. ]+\] 0 d/);                                   // the dashed tear line is a real dash pattern
    }
  });
  it("rounded pieces with bleed: every card clips the dark and the light piece separately (no hairline between them)", async () => {
    const fonts = await loadVectorFonts(loader); const [page] = pageStreams(buildVectorSheetBytes(many(12), fonts));
    expect(count(page, /\bW n\b/g)).toBe(2 * 12);
    expect(count(page, /\bq\b/g)).toBeGreaterThanOrEqual(count(page, /\bQ\b/g));
    expect(count(page, /\bq\b/g)).toBe(count(page, /\bQ\b/g));                   // every save has its restore
  });
  it("the OPTIONAL die-cut line (cutLine: true): a non-printing layer in the spot colour CutContour, two rounded pieces per card", async () => {
    const fonts = await loadVectorFonts(loader); const pdf = buildVectorSheetBytes(many(12), fonts, { cutLine: true }); const raw = latin(pdf);
    expect(raw).toMatch(/\/OCProperties << \/OCGs \[4 0 R\]/);
    expect(raw).toMatch(/\/Type \/OCG \/Name \(Die-cut line/);
    expect(raw).toMatch(/\/Print << \/PrintState \/OFF >>/); expect(raw).toMatch(/\/View << \/ViewState \/ON >>/);
    expect(raw).toMatch(/\/ColorSpace << \/CS0 \[\/Separation \/CutContour \/DeviceCMYK/);
    expect(raw).toMatch(/\/Properties << \/OC0 4 0 R >>/);
    const [page] = pageStreams(pdf);
    expect(count(page, /\/CS0 CS 1 SCN/g)).toBe(12);
    expect(count(page, /\bEMC\b/g)).toBe(12);
    const block = page.split("/OC /OC0 BDC")[1].split("EMC")[0];
    expect(count(block, /\bS\b/g)).toBe(2);                                         // dark piece + light piece outlines
    expect(count(block, /\bc\b/g)).toBe(8);                                         // 4 rounded corners each
  });
  it("by default there is NO die-cut layer at all (phone viewers would show it as pink lines): no layer, no spot colour, no marked content", async () => {
    const fonts = await loadVectorFonts(loader); const pdf = buildVectorSheetBytes(many(12), fonts); const raw = latin(pdf);
    for (const bad of ["OCProperties", "/OCG", "/Properties", "Separation", "CutContour", "/ColorSpace"]) expect(raw, bad).not.toContain(bad);
    const [page] = pageStreams(pdf);
    expect(page).not.toMatch(/BDC|EMC|SCN|\bCS\b/);
    expect(count(latin(buildVectorSheetBytes(many(12), fonts, { cutLine: true })), /Separation/g)).toBe(1);
  });
  it("each card sits in its grid cell: the die-cut outline of card i starts exactly where sheetCell(i) says (4 -> corner radius 3 mm)", async () => {
    const fonts = await loadVectorFonts(loader); const [page] = pageStreams(buildVectorSheetBytes(many(12), fonts, { cutLine: true }));
    const blocks = page.split("/OC /OC0 BDC").slice(1);
    expect(blocks).toHaveLength(12);
    const PT = 72 / 25.4;
    blocks.forEach((blk, i) => {
      const m = /([\d.]+) ([\d.]+) m/.exec(blk)!;                          // first point: top edge of the dark piece, after the 4 mm corner
      const { x, y } = sheetCell(i);
      expect(Number(m[1])).toBeCloseTo((x + 3) * PT, 1);
      expect(Number(m[2])).toBeCloseTo((297 - y) * PT, 1);
    });
  });
  it("different URLs draw different QR geometry; the same card twice is byte-identical", async () => {
    const fonts = await loadVectorFonts(loader);
    const [a, b] = [pageStreams(buildVectorSheetBytes([CARDS[0]], fonts))[0], pageStreams(buildVectorSheetBytes([CARDS[0]], fonts))[0]];
    expect(a).toBe(b);
    expect(pageStreams(buildVectorSheetBytes([{ ...CARDS[0], url: "https://qrwith.vercel.app/q/ZZZZZZZZZZZZ", token: "ZZZZZZZZZZZZ" }], fonts))[0]).not.toBe(a);
    expect(pageStreams(buildVectorSheetBytes([CARDS[1]], fonts))[0]).not.toBe(a);          // masked vs real code
  });
  it("a long code text is shrunk to fit the strip, never cut", async () => {
    const fonts = await loadVectorFonts(loader);
    const normal = pageStreams(buildVectorSheetBytes([CARDS[0]], fonts))[0].length;
    const long = pageStreams(buildVectorSheetBytes([{ ...CARDS[0], code: "ABCD EFGH JKMN PQRS TUVW XYZ2 3456 7890" }], fonts))[0].length;
    expect(long).toBeGreaterThan(normal);
  });
  it("buildVectorSheetPdf: an application/pdf Blob; progress reports every card in order", async () => {
    const progress: number[] = [];
    const blob = await buildVectorSheetPdf(many(11), { loader, onProgress: (d) => progress.push(d) });
    expect(blob.type).toBe("application/pdf"); expect(blob.size).toBeGreaterThan(5000);
    expect(progress).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
  it("the Blob is the same document as the bytes", async () => {
    const fonts = await loadVectorFonts(loader);
    const blob = await buildVectorSheetPdf(CARDS, { loader }); const bytes = buildVectorSheetBytes(CARDS, fonts);
    expect(blob.size).toBe(bytes.length);
  });
  it("100 cards (9 pages) build quickly and stay small (vector, compressed)", async () => {
    const fonts = await loadVectorFonts(loader);
    const t0 = Date.now(); const pdf = buildVectorSheetBytes(many(100), fonts);
    expect(Date.now() - t0).toBeLessThan(10000); expect(pdf.length).toBeLessThan(3_000_000);
    expect(count(latin(pdf), /\/Type \/Page /g)).toBe(9);
  });
  it("a missing font file gives a clear error instead of a broken PDF", async () => {
    await expect(loadVectorFonts(async () => { throw new Error("Could not load the font Geist-Bold.ttf (404)."); })).rejects.toThrow(/Geist-Bold/);
  });
  it("buildPdf alone: valid with zero content and a title; without layers there is no OCProperties", () => {
    const c = new PageCanvas(10, 10); const pdf = latin(buildPdf([{ canvas: c, trimInsetMm: 0 }], { title: "T (x)", producer: "P" }));
    expect(pdf).toContain("/Title (T \\(x\\))"); expect(pdf).not.toContain("OCProperties");
  });
  it("sheet geometry check: cell 0 starts 28 mm from the left and 6.5 mm from the top", () => {
    expect(sheetCell(0)).toEqual({ x: 28, y: 6.5 }); expect(SHEET.bleed).toBe(1.5); expect(STICKER_MM.w + SHEET.gapX).toBe(54); expect(STICKER_H_MM + SHEET.gapY).toBe(72);
  });
});
