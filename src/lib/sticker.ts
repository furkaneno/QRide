import QRCode from "qrcode";
import { LOGO } from "@/config/logo";
import { formatSerial } from "./serial";

import { COLORS, LAYOUT, STICKER_H_MM, STICKER_MM } from "./sticker-layout";
export { STICKER_MM } from "./sticker-layout";
export const PX_PER_MM = 300 / 25.4; // 300 dpi
/** Every card carries the tear-off activation strip, so the height is constant. (The argument is kept for older callers.) */
export const stickerHeightMm = (_hasCode?: boolean) => STICKER_H_MM; // eslint-disable-line @typescript-eslint/no-unused-vars

/** `code` is the plain activation code. Without it the strip is still drawn, with a masked placeholder (never a fake code). */
export interface StickerInput { url: string; token: string; code?: string }

export const MASKED_CODE = "•••• •••• •••• ••••";

const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';
const MONO = '"Consolas", "Courier New", ui-monospace, monospace';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, font: (px: number) => string, startPx: number, maxWidth: number) {
  let px = startPx;
  ctx.font = font(px);
  while (ctx.measureText(text).width > maxWidth && px > 4) { px -= 0.5; ctx.font = font(px); }
}

/** The QRwith mark on a white rounded tile, drawn from the shared logo geometry (same as the website logo and the icons). */
export function drawLogoMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const k = size / 192;
  const pal = LOGO.light;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.fillStyle = pal.tile;
  roundRect(ctx, 0, 0, 192, 192, 44); ctx.fill();
  ctx.translate(96, 96); ctx.scale(LOGO.tileScale, LOGO.tileScale); ctx.translate(-LOGO.glyphCenter[0], -LOGO.glyphCenter[1]);
  ctx.lineCap = "round"; ctx.lineJoin = "miter";
  ctx.strokeStyle = pal.frame; ctx.lineWidth = LOGO.bracketWidth;
  for (const d of LOGO.brackets) ctx.stroke(new Path2D(d));
  ctx.fillStyle = pal.bubble; ctx.fill(new Path2D(LOGO.bubble));
  ctx.strokeStyle = pal.lines; ctx.lineWidth = LOGO.lineWidth;
  for (const d of LOGO.lines) ctx.stroke(new Path2D(d));
  ctx.restore();
}

/** Draws one sticker to a PNG data URL (browser only). Same image feeds the print sheet and the PDF. */
export function renderSticker(input: StickerInput, pxPerMm = PX_PER_MM): string {
  const mm = (v: number) => v * pxPerMm;
  const W = Math.round(mm(STICKER_MM.w));
  const H = Math.round(mm(stickerHeightMm()));
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  // Two rounded pieces that touch along the tear line (the corners where they meet leave small notches). Outside them the PNG is transparent.
  const cornerR = mm(LAYOUT.corner), tearY = mm(STICKER_MM.top);
  ctx.fillStyle = COLORS.dark; roundRect(ctx, 0, 0, W, tearY, cornerR); ctx.fill();

  // logo mark + name, centred at the top (same mark as the website)
  const logoSize = mm(LAYOUT.logo.size), gap = mm(LAYOUT.logo.gap), name = "QRwith";
  ctx.textBaseline = "middle"; ctx.font = `700 ${mm(LAYOUT.logo.nameSize)}px ${FONT}`;
  const nameW = ctx.measureText(name).width;
  const groupX = (W - (logoSize + gap + nameW)) / 2, headY = mm(LAYOUT.logo.y);
  drawLogoMark(ctx, groupX, headY, logoSize);
  ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "left";
  ctx.fillText(name, groupX + logoSize + gap, headY + logoSize / 2 + mm(LAYOUT.logo.nameDy));

  ctx.textAlign = "center";
  ctx.fillStyle = COLORS.mint; ctx.font = `600 ${mm(LAYOUT.caption.size)}px ${FONT}`; ctx.fillText("Ulaşmak için kodu tarayın", W / 2, mm(LAYOUT.caption.y));

  // large white square QR card: nearly the full width of the sticker (the sticker itself keeps its size)
  const card = mm(LAYOUT.qr.card), cx = (W - card) / 2, cy = mm(LAYOUT.qr.y);
  ctx.fillStyle = "#FFFFFF"; roundRect(ctx, cx, cy, card, card, mm(LAYOUT.qr.radius)); ctx.fill();
  const qr = QRCode.create(input.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size, quiet = LAYOUT.qr.quiet; // the white card around the code already provides the quiet zone
  const area = card - mm(LAYOUT.qr.pad) * 2;
  const mod = area / (n + quiet * 2);
  const ox = cx + (card - mod * n) / 2, oy = cy + (card - mod * n) / 2;
  ctx.fillStyle = COLORS.dark;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) ctx.fillRect(Math.floor(ox + c * mod), Math.floor(oy + r * mod), Math.ceil(mod), Math.ceil(mod));

  // serial number: one block, "#" prefix, so it is not mistaken for the activation code
  ctx.fillStyle = COLORS.mint; ctx.font = `700 ${mm(LAYOUT.serial.size)}px ${MONO}`; ctx.fillText(formatSerial(input.token), W / 2, mm(LAYOUT.serial.y));

  // --- tear-off strip with activation code (always drawn)
  {
    const top = mm(STICKER_MM.top);
    ctx.fillStyle = COLORS.light; roundRect(ctx, 0, top, W, H - top, cornerR); ctx.fill();
    

    ctx.fillStyle = COLORS.dark;
    ctx.font = `700 ${mm(LAYOUT.strip.label.size)}px ${FONT}`;
    ctx.fillText("AKTİVASYON KODU", W / 2, mm(STICKER_MM.top + LAYOUT.strip.label.dy));
    const shown = input.code ?? MASKED_CODE;
    ctx.fillStyle = input.code ? COLORS.dark : "rgba(18,60,50,.45)";
    fitText(ctx, shown, (px) => `700 ${px}px ${MONO}`, mm(LAYOUT.strip.code.size), mm(LAYOUT.strip.code.maxW));
    ctx.fillText(shown, W / 2, mm(STICKER_MM.top + LAYOUT.strip.code.dy));
    ctx.fillStyle = COLORS.ink;
    const note = "Bu kısmı aktif ettikten sonra koparıp atınız";
    fitText(ctx, note, (px) => `italic 500 ${px}px ${FONT}`, mm(LAYOUT.strip.note.size), mm(LAYOUT.strip.note.maxW));
    ctx.fillText(note, W / 2, mm(STICKER_MM.top + LAYOUT.strip.note.dy));
  }

  ctx.strokeStyle = COLORS.mint; ctx.lineWidth = mm(0.4);
  roundRect(ctx, 0, 0, W, tearY, cornerR); ctx.stroke(); roundRect(ctx, 0, tearY, W, H - tearY, cornerR); ctx.stroke();
  // the dashed tear line is drawn LAST so the outlines of the two pieces do not hide it
  ctx.strokeStyle = COLORS.brand; ctx.lineWidth = mm(LAYOUT.tear.width); ctx.setLineDash([mm(LAYOUT.tear.dash[0]), mm(LAYOUT.tear.dash[1])]);
  ctx.beginPath(); ctx.moveTo(mm(LAYOUT.tear.inset), tearY); ctx.lineTo(W - mm(LAYOUT.tear.inset), tearY); ctx.stroke(); ctx.setLineDash([]);
  return canvas.toDataURL("image/png");
}

/** Render many stickers, yielding to the UI between each so a progress counter can update. */
export async function renderStickers(items: StickerInput[], onProgress?: (done: number) => void): Promise<string[]> {
  const out: string[] = [];
  for (let i = 0; i < items.length; i++) {
    out.push(renderSticker(items[i]));
    onProgress?.(i + 1);
    if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}
