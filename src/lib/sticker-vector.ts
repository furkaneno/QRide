import opentype from "opentype.js";
import QRCode from "qrcode";
import { LOGO } from "@/config/logo";
import { buildPdf, PageCanvas, parseSvgPath, roundRectSegs, type Seg } from "./pdf-vector";
import { formatSerial } from "./serial";
import { BLEED_MM, COLORS, LAYOUT, STICKER_H_MM, STICKER_MM } from "./sticker-layout";
import { MASKED_CODE, type StickerInput } from "./sticker";

/**
 * The cards as a PURE VECTOR PDF for the print shop: the logo and the QR code are drawn as paths, every letter is converted
 * to outlines (no fonts to embed or substitute), nothing is a PNG / JPEG. One card per page; the page is the card plus a
 * 3 mm bleed on every side (MediaBox = BleedBox), the TrimBox marks the exact cut edge (60 x 98 mm, rounded corners 4 mm are
 * the die-cut's job, the artwork is full-bleed rectangles). Colours are RGB.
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

/* ---- one card, drawn with its trim corner at (ox, oy) on a page that also holds the bleed */

export function drawVectorCard(c: PageCanvas, input: StickerInput, fonts: VectorFonts, ox: number, oy: number, bleed: number) {
  const W = STICKER_MM.w, top = STICKER_MM.top;
  const X = (v: number) => ox + v, Y = (v: number) => oy + v;

  // backgrounds run into the bleed on every outer side
  c.save();
  c.fillColor(COLORS.dark); c.rect(X(-bleed), Y(-bleed), W + 2 * bleed, top + bleed); c.fill();
  c.fillColor(COLORS.light); c.rect(X(-bleed), Y(top), W + 2 * bleed, STICKER_MM.strip + bleed); c.fill();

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

  // tear-off line + activation strip
  c.save();
  c.strokeColor(COLORS.brand); c.lineWidth(LAYOUT.tear.width); c.dash(LAYOUT.tear.dash);
  c.strokePath([["M", X(LAYOUT.tear.inset), Y(top)], ["L", X(W - LAYOUT.tear.inset), Y(top)]]);
  c.restore();
  const S = LAYOUT.strip;
  drawText(c, fonts.bold, "AKTİVASYON KODU", X(W / 2), Y(top + S.label.dy), S.label.size, COLORS.dark);
  drawText(c, fonts.mono, input.code ?? MASKED_CODE, X(W / 2), Y(top + S.code.dy), S.code.size, input.code ? COLORS.dark : COLORS.codeMasked, S.code.maxW);
  drawText(c, fonts.italic, "Bu kısmı aktif ettikten sonra koparıp atınız", X(W / 2), Y(top + S.note.dy), S.note.size, COLORS.ink, S.note.maxW);
  c.restore();
}

export interface VectorOptions { bleedMm?: number; onProgress?: (done: number) => void }

/** Pure function: the PDF bytes (one card per page). */
export function buildVectorCardsBytes(items: StickerInput[], fonts: VectorFonts, opts: VectorOptions = {}): Uint8Array {
  const b = opts.bleedMm ?? BLEED_MM;
  const pages = items.map((it, i) => {
    const canvas = new PageCanvas(STICKER_MM.w + 2 * b, STICKER_H_MM + 2 * b);
    drawVectorCard(canvas, it, fonts, b, b, b);
    opts.onProgress?.(i + 1);
    return { canvas, trimInsetMm: b };
  });
  return buildPdf(pages, { title: "QRwith cards (vector, 3 mm bleed)", producer: "QRwith" });
}

/** Browser entry: loads the fonts, builds the vector PDF, yields to the UI between cards. */
export async function buildVectorCardsPdf(items: StickerInput[], opts: VectorOptions & { loader?: FontLoader } = {}): Promise<Blob> {
  const fonts = await loadVectorFonts(opts.loader);
  const b = opts.bleedMm ?? BLEED_MM;
  const pages: { canvas: PageCanvas; trimInsetMm: number }[] = [];
  for (let i = 0; i < items.length; i++) {
    const canvas = new PageCanvas(STICKER_MM.w + 2 * b, STICKER_H_MM + 2 * b);
    drawVectorCard(canvas, items[i], fonts, b, b, b);
    pages.push({ canvas, trimInsetMm: b });
    opts.onProgress?.(i + 1);
    if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0));
  }
  const bytes = buildPdf(pages, { title: "QRwith cards (vector, 3 mm bleed)", producer: "QRwith" });
  return new Blob([bytes as BlobPart], { type: "application/pdf" });
}
