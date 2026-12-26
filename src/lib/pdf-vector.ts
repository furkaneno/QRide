import { zlibSync } from "fflate";

/**
 * A tiny PDF writer for PURE VECTOR pages: paths, fills, strokes. No images, no fonts (text is converted to outlines
 * before it gets here), so what the print shop receives is geometry only. Units are millimetres, y measured from the TOP.
 */
export type Seg = ["M", number, number] | ["L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];
type Mat = [number, number, number, number, number, number];

const PT = 72 / 25.4;
// 0.01 pt = 0.0035 mm: far finer than any press can print
const n = (v: number) => { const s = v.toFixed(2); return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") || "0" : s; };

/** "#RRGGBB" -> "r g b" in 0..1 */
export function rgb(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Bad colour ${hex}`);
  const v = parseInt(m[1], 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => n(c / 255)).join(" ");
}

/* ---------------------------------------------------------------- SVG path data -> segments (absolute) */

const KAPPA = 0.5522847498307936;

function arcToCubics(x1: number, y1: number, rx: number, ry: number, phiDeg: number, fa: number, fs: number, x2: number, y2: number): Seg[] {
  if (rx === 0 || ry === 0 || (x1 === x2 && y1 === y2)) return [["L", x2, y2]];
  rx = Math.abs(rx); ry = Math.abs(ry);
  const phi = (phiDeg * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cos * dx + sin * dy, y1p = -sin * dx + cos * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const sign = fa === fs ? -1 : 1;
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = sign * Math.sqrt(Math.max(0, num / den));
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cos * cxp - sin * cyp + (x1 + x2) / 2, cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dth > 0) dth -= 2 * Math.PI; else if (fs && dth < 0) dth += 2 * Math.PI;
  const parts = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2) - 1e-9));
  const step = dth / parts, t = (4 / 3) * Math.tan(step / 4);
  const out: Seg[] = [];
  let a = th1;
  for (let i = 0; i < parts; i++) {
    const a2 = a + step;
    const c1 = Math.cos(a), s1 = Math.sin(a), c2 = Math.cos(a2), s2 = Math.sin(a2);
    const pt = (px: number, py: number): [number, number] => [cos * rx * px - sin * ry * py + cx, sin * rx * px + cos * ry * py + cy];
    const p1 = pt(c1 - t * s1, s1 + t * c1), p2 = pt(c2 + t * s2, s2 - t * c2), p3 = pt(c2, s2);
    out.push(["C", p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]);
    a = a2;
  }
  const last = out[out.length - 1] as ["C", number, number, number, number, number, number];
  last[5] = x2; last[6] = y2; // no drift at the end point
  return out;
}

/** Parses SVG path data (M L H V C S Q T A Z, absolute and relative) into absolute moves, lines and cubic curves. */
export function parseSvgPath(d: string): Seg[] {
  let i = 0;
  const ws = () => { while (i < d.length && /[\s,]/.test(d[i])) i++; };
  const num = (): number => {
    ws();
    const m = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/.exec(d.slice(i));
    if (!m) throw new Error(`Bad path data near "${d.slice(i, i + 12)}"`);
    i += m[0].length; return parseFloat(m[0]);
  };
  const flag = (): number => { ws(); const c = d[i]; if (c !== "0" && c !== "1") throw new Error("Bad arc flag"); i++; return c === "1" ? 1 : 0; };
  const more = () => { ws(); return i < d.length && !/[a-zA-Z]/.test(d[i]); };
  const out: Seg[] = [];
  let x = 0, y = 0, sx = 0, sy = 0, cmd = "", lcx = 0, lcy = 0, lastCmd = "";
  while (true) {
    ws();
    if (i >= d.length) break;
    if (/[a-zA-Z]/.test(d[i])) { cmd = d[i++]; if (cmd === "Z" || cmd === "z") { out.push(["Z"]); x = sx; y = sy; lastCmd = "Z"; continue; } }
    else if (!cmd) throw new Error("Path data must start with a command");
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    do {
      if (C === "M") { const nx = num() + (rel ? x : 0), ny = num() + (rel ? y : 0); out.push(["M", nx, ny]); x = sx = nx; y = sy = ny; cmd = rel ? "l" : "L"; lastCmd = "M"; break; }
      else if (C === "L") { x = num() + (rel ? x : 0); y = num() + (rel ? y : 0); out.push(["L", x, y]); }
      else if (C === "H") { x = num() + (rel ? x : 0); out.push(["L", x, y]); }
      else if (C === "V") { y = num() + (rel ? y : 0); out.push(["L", x, y]); }
      else if (C === "C") { const a = num() + (rel ? x : 0), b = num() + (rel ? y : 0), c = num() + (rel ? x : 0), e = num() + (rel ? y : 0), f = num() + (rel ? x : 0), g = num() + (rel ? y : 0); out.push(["C", a, b, c, e, f, g]); lcx = c; lcy = e; x = f; y = g; }
      else if (C === "S") { const a = lastCmd === "C" || lastCmd === "S" ? 2 * x - lcx : x, b = lastCmd === "C" || lastCmd === "S" ? 2 * y - lcy : y; const c = num() + (rel ? x : 0), e = num() + (rel ? y : 0), f = num() + (rel ? x : 0), g = num() + (rel ? y : 0); out.push(["C", a, b, c, e, f, g]); lcx = c; lcy = e; x = f; y = g; }
      else if (C === "Q") { const qx = num() + (rel ? x : 0), qy = num() + (rel ? y : 0), ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0); out.push(["C", x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey]); lcx = qx; lcy = qy; x = ex; y = ey; }
      else if (C === "T") { const qx = lastCmd === "Q" || lastCmd === "T" ? 2 * x - lcx : x, qy = lastCmd === "Q" || lastCmd === "T" ? 2 * y - lcy : y; const ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0); out.push(["C", x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), ex + (2 / 3) * (qx - ex), ey + (2 / 3) * (qy - ey), ex, ey]); lcx = qx; lcy = qy; x = ex; y = ey; }
      else if (C === "A") { const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag(); const ex = num() + (rel ? x : 0), ey = num() + (rel ? y : 0); out.push(...arcToCubics(x, y, rx, ry, rot, fa, fs, ex, ey)); x = ex; y = ey; }
      else throw new Error(`Unsupported path command ${cmd}`);
      lastCmd = C;
    } while (more());
  }
  return out;
}

/** Rounded rectangle as cubic curves. */
export function roundRectSegs(x: number, y: number, w: number, h: number, r: number): Seg[] {
  r = Math.min(r, w / 2, h / 2); const k = r * KAPPA;
  return [
    ["M", x + r, y], ["L", x + w - r, y], ["C", x + w - r + k, y, x + w, y + r - k, x + w, y + r],
    ["L", x + w, y + h - r], ["C", x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h],
    ["L", x + r, y + h], ["C", x + r - k, y + h, x, y + h - r + k, x, y + h - r],
    ["L", x, y + r], ["C", x, y + r - k, x + r - k, y, x + r, y], ["Z"],
  ];
}

/* ---------------------------------------------------------------- page drawing */

export class PageCanvas {
  private ops: string[] = [];
  private m: Mat = [1, 0, 0, 1, 0, 0];
  private stack: Mat[] = [];
  constructor(readonly widthMm: number, readonly heightMm: number) {}

  private pt(x: number, y: number): string {
    const X = this.m[0] * x + this.m[2] * y + this.m[4], Y = this.m[1] * x + this.m[3] * y + this.m[5];
    return `${n(X * PT)} ${n((this.heightMm - Y) * PT)}`;
  }
  private get scale() { return Math.sqrt(Math.abs(this.m[0] * this.m[3] - this.m[1] * this.m[2])); }

  save() { this.stack.push([...this.m] as Mat); this.ops.push("q"); }
  restore() { const m = this.stack.pop(); if (m) this.m = m; this.ops.push("Q"); }
  translate(tx: number, ty: number) { this.m = [this.m[0], this.m[1], this.m[2], this.m[3], this.m[0] * tx + this.m[2] * ty + this.m[4], this.m[1] * tx + this.m[3] * ty + this.m[5]]; }
  scaleBy(s: number) { this.m = [this.m[0] * s, this.m[1] * s, this.m[2] * s, this.m[3] * s, this.m[4], this.m[5]]; }

  fillColor(hex: string) { this.ops.push(`${rgb(hex)} rg`); }
  strokeColor(hex: string) { this.ops.push(`${rgb(hex)} RG`); }
  lineWidth(mm: number) { this.ops.push(`${n(mm * this.scale * PT)} w`); }
  lineCap(c: 0 | 1 | 2) { this.ops.push(`${c} J`); }
  lineJoin(j: 0 | 1 | 2) { this.ops.push(`${j} j`); }
  dash(pattern: readonly number[] | null) { this.ops.push(pattern ? `[${pattern.map((v) => n(v * this.scale * PT)).join(" ")}] 0 d` : "[] 0 d"); }

  path(segs: readonly Seg[]) {
    for (const s of segs) {
      if (s[0] === "M") this.ops.push(`${this.pt(s[1], s[2])} m`);
      else if (s[0] === "L") this.ops.push(`${this.pt(s[1], s[2])} l`);
      else if (s[0] === "C") this.ops.push(`${this.pt(s[1], s[2])} ${this.pt(s[3], s[4])} ${this.pt(s[5], s[6])} c`);
      else this.ops.push("h");
    }
  }
  rect(x: number, y: number, w: number, h: number) { this.path([["M", x, y], ["L", x + w, y], ["L", x + w, y + h], ["L", x, y + h], ["Z"]]); }
  fill() { this.ops.push("f"); }
  /** Clips everything that follows (until restore) to the path drawn last. */
  clip() { this.ops.push("W n"); }
  clipRect(x: number, y: number, w: number, h: number) { this.rect(x, y, w, h); this.clip(); }
  /** Starts drawing into optional-content layer #i (see PdfOptions.layers). Must be closed with endLayer(). */
  beginLayer(i: number) { this.ops.push(`/OC /OC${i} BDC`); }
  endLayer() { this.ops.push("EMC"); }
  /** Stroke colour = spot colour #i (see PdfOptions.spots), full tint. */
  spotStroke(i: number) { this.ops.push(`/CS${i} CS 1 SCN`); }
  stroke() { this.ops.push("S"); }
  fillPath(segs: readonly Seg[], hex?: string) { if (hex) this.fillColor(hex); this.path(segs); this.fill(); }
  strokePath(segs: readonly Seg[]) { this.path(segs); this.stroke(); }

  get content(): string { return this.ops.join("\n"); }
}

/* ---------------------------------------------------------------- PDF file */

export interface PdfPage { canvas: PageCanvas; /** trim edge inset from every side, mm (the rest is bleed) */ trimInsetMm: number }
export interface PdfOptions {
  /** Optional-content layers (usable with canvas.beginLayer(i)). They show on screen but are NOT printed by default. */
  layers?: { name: string }[];
  /** Spot colours (usable with canvas.spotStroke(i)); `cmyk` is the fallback appearance. */
  spots?: { name: string; cmyk: [number, number, number, number] }[];
}

const enc = new TextEncoder();

export function buildPdf(pages: PdfPage[], info: { title: string; producer: string; creator?: string }, opts: PdfOptions = {}): Uint8Array {
  const layers = opts.layers ?? [], spots = opts.spots ?? [];
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let pos = 0;
  const push = (b: Uint8Array) => { chunks.push(b); pos += b.length; };
  const text = (s: string) => push(enc.encode(s));
  const obj = (id: number, body: string | (() => void)) => { offsets[id] = pos; text(`${id} 0 obj\n`); if (typeof body === "string") text(body); else body(); text("\nendobj\n"); };
  const esc = (s: string) => s.replace(/[\\()]/g, "\\$&").replace(/[^\x20-\x7e]/g, "?");

  text("%PDF-1.5\n%\xE2\xE3\xCF\xD3\n"); // (binary comment: tells tools this is a binary file)
  // ids: 1 catalog, 2 pages, 3 info, 4.. layers, then page i -> first + 2i, its content -> first + 2i + 1
  const ocgIds = layers.map((_, i) => 4 + i);
  const first = 4 + layers.length;
  const pageIds = pages.map((_, i) => first + i * 2);
  const ocRefs = ocgIds.map((id) => `${id} 0 R`).join(" ");
  const oc = layers.length
    ? ` /OCProperties << /OCGs [${ocRefs}] /D << /Order [${ocRefs}] /ON [${ocRefs}] /AS [<< /Event /Print /Category [/Print] /OCGs [${ocRefs}] >> << /Event /View /Category [/View] /OCGs [${ocRefs}] >> << /Event /Export /Category [/Export] /OCGs [${ocRefs}] >>] >> >>`
    : "";
  obj(1, `<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >>${oc} >>`);
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] >>`);
  obj(3, `<< /Title (${esc(info.title)}) /Producer (${esc(info.producer)}) /Creator (${esc(info.creator ?? info.producer)}) >>`);
  layers.forEach((l, i) => obj(ocgIds[i], `<< /Type /OCG /Name (${esc(l.name)}) /Intent [/View /Design] /Usage << /View << /ViewState /ON >> /Print << /PrintState /OFF >> /Export << /ExportState /OFF >> >> >>`));
  const props = layers.length ? ` /Properties << ${ocgIds.map((id, i) => `/OC${i} ${id} 0 R`).join(" ")} >>` : "";
  const cspaces = spots.length
    ? ` /ColorSpace << ${spots.map((sp, i) => `/CS${i} [/Separation /${sp.name.replace(/[^A-Za-z0-9_-]/g, "")} /DeviceCMYK << /FunctionType 2 /Domain [0 1] /C0 [0 0 0 0] /C1 [${sp.cmyk.map(n).join(" ")}] /N 1 >>]`).join(" ")} >>`
    : "";
  pages.forEach((pg, i) => {
    const W = n(pg.canvas.widthMm * PT), H = n(pg.canvas.heightMm * PT), b = n(pg.trimInsetMm * PT);
    const tr = `[${b} ${b} ${n(pg.canvas.widthMm * PT - pg.trimInsetMm * PT)} ${n(pg.canvas.heightMm * PT - pg.trimInsetMm * PT)}]`;
    obj(first + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /CropBox [0 0 ${W} ${H}] /BleedBox [0 0 ${W} ${H}] /TrimBox ${tr} /ArtBox ${tr} /Resources <<${props}${cspaces} >> /Contents ${first + i * 2 + 1} 0 R >>`);
    const data = zlibSync(enc.encode(pg.canvas.content), { level: 9 });
    obj(first + i * 2 + 1, () => { text(`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`); push(data); text("\nendstream"); });
  });
  const count = first + pages.length * 2;
  const xref = pos;
  text(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id++) text(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  text(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(pos); let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
