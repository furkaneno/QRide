import opentype from "opentype.js";
import QRCode from "qrcode";
import { LOGO } from "@/config/logo";
import { buildPdf, PageCanvas, parseSvgPath, roundRectSegs, type Seg } from "./pdf-vector";
import { formatSerial } from "./serial";
import { COLORS, LAYOUT, SHEET, SHEET_PER_PAGE, STICKER_MM, sheetCell } from "./sticker-layout";
import { MASKED_CODE, type StickerInput } from "./sticker";

/**
 * The cards as a PURE VECTOR PDF for the print shop: the logo and the QR code are drawn as paths, every letter is converted
 * to outlines (no fonts to embed or substitute), nothing is a PNG / JPEG.
 *
 * Layout: A4 pages, 3 x 4 = 12 cards per page, centred, with gaps (8 mm between columns, 4 mm between rows) and margins.
 * The card is two rounded pieces (dark QR piece + small light tear-off strip, 3 mm corners) that touch along the dashed tear line.
 * Every piece has 1.5 mm of bleed (artwork running past the cut line). Optionally (cutLine: true) the true cut line is added on a
 * separate "die-cut" layer in the spot colour CutContour. It is OFF by default: phone PDF viewers ignore layer visibility and
 * would show it as a thin pink outline. Colours are RGB.
 */
export interface VectorFonts { bold: opentype.Font; italic: opentype.Font; mono: opentype.Font }

const FONT_FILES = { bold: "Geist-Bold.ttf", italic: "Geist-Italic.ttf", mono: "GeistMono-Bold.ttf" } as const;
type FontLoader = (file: string) => Promise<ArrayBuffer>;

const browserLoader: FontLoader = async (file) => {
  const res = await fetch(`/fonts/${file}`);
  if (!res.ok) throw new Error(`Could not load the font ${file} (${res.status}).`);
  return res.arrayBuffer();
};
let cached: Promise<VectorFonts> | null = null;

/** Loads (once) the three font files shipped in /public/fonts. Pass a loader to read them from somewhere else (tests). */
export function loadVectorFonts(loader?: FontLoader): Promise<VectorFonts> {
  if (loader) return load(loader);
  cached ??= load(browserLoader).catch((e) => { cached = null; throw e; });
  return cached;
}
async function load(loader: FontLoader): Promise<VectorFonts> {
  const [bold, italic, mono] = await Promise.all([loader(FONT_FILES.bold), loader(FONT_FILES.italic), loader(FONT_FILES.mono)]);
  return { bold: opentype.parse(bold), italic: opentype.parse(italic), mono: opentype.parse(mono) };
}

/* ---- text as outlines */

function glyphSegs(font: opentype.Font, text: string, x: number, baseline: number, size: number): Seg[] {
  const out: Seg[] = [];
  let cx = 0, cy = 0;
  for (const c of font.getPath(text, x, baseline, size).commands) {
    if (c.type === "M") { out.push(["M", c.x, c.y]); cx = c.x; cy = c.y; }
    else if (c.type === "L") { out.push(["L", c.x, c.y]); cx = c.x; cy = c.y; }
    else if (c.type === "C") { out.push(["C", c.x1, c.y1, c.x2, c.y2, c.x, c.y]); cx = c.x; cy = c.y; }
    else if (c.type === "Q") { out.push(["C", cx + (2 / 3) * (c.x1 - cx), cy + (2 / 3) * (c.y1 - cy), c.x + (2 / 3) * (c.x1 - c.x), c.y + (2 / 3) * (c.y1 - c.y), c.x, c.y]); cx = c.x; cy = c.y; }
    else out.push(["Z"]);
  }
  return out;
}
const width = (font: opentype.Font, text: string, size: number) => font.getAdvanceWidth(text, size, { kerning: true });
/** The baseline that puts the middle of the capital letters on `yMid` (looks centred for caps and for lower case alike). */
const baselineFor = (font: opentype.Font, yMid: number, size: number) => yMid + ((font.tables.os2?.sCapHeight ?? font.unitsPerEm * 0.7) / font.unitsPerEm) * size / 2;

function drawText(c: PageCanvas, font: opentype.Font, text: string, cx: number, yMid: number, size: number, color: string, maxW?: number) {
  let s = size;
  if (maxW) while (width(font, text, s) > maxW && s > 1) s -= 0.05;
  const w = width(font, text, s);
  c.fillPath(glyphSegs(font, text, cx - w / 2, baselineFor(font, yMid, s), s), color);
  return { size: s, width: w };
}

/* ---- the logo mark (same geometry as the website logo and the PNG card) */

function drawLogo(c: PageCanvas, x: number, y: number, size: number) {
  const pal = LOGO.light, k = size / 192;
  c.save();
  c.translate(x, y); c.scaleBy(k);
  c.fillPath(roundRectSegs(0, 0, 192, 192, 44), pal.tile);
  c.translate(96, 96); c.scaleBy(LOGO.tileScale); c.translate(-LOGO.glyphCenter[0], -LOGO.glyphCenter[1]);
  c.lineCap(1); c.lineJoin(0);
  c.strokeColor(pal.frame); c.lineWidth(LOGO.bracketWidth);
  for (const d of LOGO.brackets) c.strokePath(parseSvgPath(d));
  c.fillPath(parseSvgPath(LOGO.bubble), pal.bubble);
  c.strokeColor(pal.lines); c.lineWidth(LOGO.lineWidth);
  for (const d of LOGO.lines) c.strokePath(parseSvgPath(d));
  c.restore();
}

/* ---- one card, drawn with its top-left (trim) corner at (ox, oy) on the page */

export interface CardOptions { bleed: number; cutLine: boolean }

export function drawVectorCard(c: PageCanvas, input: StickerInput, fonts: VectorFonts, ox: number, oy: number, o: CardOptions) {
  const W = STICKER_MM.w, top = STICKER_MM.top, R = LAYOUT.corner, b = o.bleed, H = top + STICKER_MM.strip;
  const X = (v: number) => ox + v, Y = (v: number) => oy + v;

  // --- artwork with bleed: each piece grown by `b` all round (rounded corners grow to R + b). The dark piece is clipped just
  // below the tear line and the light piece is drawn over that overlap, so the two never leave a hairline between them.
  c.save();
  c.clipRect(X(-b - 1), Y(-b - 1), W + 2 * b + 2, top + b + 1 + 0.2);
  c.fillPath(roundRectSegs(X(-b), Y(-b), W + 2 * b, top + 2 * b, R + b), COLORS.dark);
  c.restore();
  c.save();
  c.clipRect(X(-b - 1), Y(top), W + 2 * b + 2, STICKER_MM.strip + b + 1);
  c.fillPath(roundRectSegs(X(-b), Y(top - b), W + 2 * b, STICKER_MM.strip + 2 * b, R + b), COLORS.light);
  c.restore();

  // logo + name, centred at the top
  const L = LAYOUT.logo;
  const nameW = width(fonts.bold, "QRwith", L.nameSize);
  const gx = (W - (L.size + L.gap + nameW)) / 2;
  drawLogo(c, X(gx), Y(L.y), L.size);
  c.fillPath(glyphSegs(fonts.bold, "QRwith", X(gx + L.size + L.gap), baselineFor(fonts.bold, Y(L.y + L.size / 2 + L.nameDy), L.nameSize), L.nameSize), COLORS.white);

  drawText(c, fonts.bold, "Ulaşmak için kodu tarayın", X(W / 2), Y(LAYOUT.caption.y), LAYOUT.caption.size, COLORS.mint);

  // QR: a white card with the code as ONE path of rectangles (runs of dark modules), real geometry
  const Q = LAYOUT.qr, cx = (W - Q.card) / 2;
  c.fillPath(roundRectSegs(X(cx), Y(Q.y), Q.card, Q.card, Q.radius), COLORS.white);
  const qr = QRCode.create(input.url, { errorCorrectionLevel: "M" });
  const cells = qr.modules.size, mod = (Q.card - Q.pad * 2) / (cells + Q.quiet * 2);
  const qx = X(cx + (Q.card - mod * cells) / 2), qy = Y(Q.y + (Q.card - mod * cells) / 2);
  const runs: Seg[] = [];
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      if (!qr.modules.get(r, col)) continue;
      let end = col; while (end + 1 < cells && qr.modules.get(r, end + 1)) end++;
      const x0 = qx + col * mod, y0 = qy + r * mod, w = (end - col + 1) * mod;
      runs.push(["M", x0, y0], ["L", x0 + w, y0], ["L", x0 + w, y0 + mod], ["L", x0, y0 + mod], ["Z"]);
      col = end;
    }
  }
  c.fillPath(runs, COLORS.dark);

  drawText(c, fonts.mono, formatSerial(input.token), X(W / 2), Y(LAYOUT.serial.y), LAYOUT.serial.size, COLORS.mint);

  // tear line (dashed) along the flat part where the two pieces touch + the activation strip
  c.save();
  c.strokeColor(COLORS.brand); c.lineWidth(LAYOUT.tear.width); c.dash(LAYOUT.tear.dash);
  c.strokePath([["M", X(LAYOUT.tear.inset), Y(top)], ["L", X(W - LAYOUT.tear.inset), Y(top)]]);
  c.restore();
  const S = LAYOUT.strip;
  drawText(c, fonts.bold, "AKTİVASYON KODU", X(W / 2), Y(top + S.label.dy), S.label.size, COLORS.dark);
  drawText(c, fonts.mono, input.code ?? MASKED_CODE, X(W / 2), Y(top + S.code.dy), S.code.size, input.code ? COLORS.dark : COLORS.codeMasked, S.code.maxW);
  drawText(c, fonts.italic, "Bu kısmı aktif ettikten sonra koparıp atınız", X(W / 2), Y(top + S.note.dy), S.note.size, COLORS.ink, S.note.maxW);

  // --- the true cut line (both pieces), spot colour CutContour on the non-printing die-cut layer
  if (o.cutLine) {
    c.save(); c.beginLayer(0);
    c.spotStroke(0); c.lineWidth(0.1); c.lineJoin(0);
    c.strokePath(roundRectSegs(X(0), Y(0), W, top, R));
    c.strokePath(roundRectSegs(X(0), Y(top), W, H - top, R));
    c.endLayer(); c.restore();
  }
}

export interface VectorOptions { onProgress?: (done: number) => void; /** add the die-cut layer (default false: some phone viewers show it as pink lines) */ cutLine?: boolean }

const PDF_INFO = { title: "QRwith cards (vector, A4 sheets 3 x 4)", producer: "QRwith" };
const PDF_OPTS = { layers: [{ name: "Die-cut line (kesim cizgisi) - not printed" }], spots: [{ name: "CutContour", cmyk: [0, 1, 0, 0] as [number, number, number, number] }] };

function makePages(items: StickerInput[], fonts: VectorFonts, opts: VectorOptions) {
  const pages: { canvas: PageCanvas; trimInsetMm: number }[] = [];
  items.forEach((it, i) => {
    const slot = i % SHEET_PER_PAGE;
    if (slot === 0) pages.push({ canvas: new PageCanvas(SHEET.pageW, SHEET.pageH), trimInsetMm: 0 });
    const { x, y } = sheetCell(slot);
    drawVectorCard(pages[pages.length - 1].canvas, it, fonts, x, y, { bleed: SHEET.bleed, cutLine: opts.cutLine ?? false });
    opts.onProgress?.(i + 1);
  });
  return pages;
}

/** Pure function: the PDF bytes (A4 sheets, 9 cards per page). */
export function buildVectorSheetBytes(items: StickerInput[], fonts: VectorFonts, opts: VectorOptions = {}): Uint8Array {
  return buildPdf(makePages(items, fonts, opts), PDF_INFO, opts.cutLine ? PDF_OPTS : {});
}

/** Browser entry: loads the fonts, builds the vector PDF page by page (the progress bar moves, the page stays responsive). */
export async function buildVectorSheetPdf(items: StickerInput[], opts: VectorOptions & { loader?: FontLoader } = {}): Promise<Blob> {
  const fonts = await loadVectorFonts(opts.loader);
  const pages: { canvas: PageCanvas; trimInsetMm: number }[] = [];
  for (let i = 0; i < items.length; i += SHEET_PER_PAGE) {
    pages.push(...makePages(items.slice(i, i + SHEET_PER_PAGE), fonts, { cutLine: opts.cutLine, onProgress: (d) => opts.onProgress?.(i + d) }));
    await new Promise((r) => setTimeout(r, 0));
  }
  return new Blob([buildPdf(pages, PDF_INFO, opts.cutLine ? PDF_OPTS : {}) as BlobPart], { type: "application/pdf" });
}
