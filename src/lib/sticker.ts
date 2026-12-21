import QRCode from "qrcode";
import { LOGO } from "@/config/logo";
import { formatSerial } from "./serial";

/** Physical sticker: 60 mm wide, 88 mm high: a 69.5 mm QR card on top and an 18.5 mm tear-off activation strip below the dashed line. */
/** The tear-off line sits at `top`: 4 mm BELOW the serial number, so tearing along it never damages the #serial (total height stays 88 mm). */
export const STICKER_MM = { w: 60, top: 69.5, strip: 18.5 } as const;
export const PX_PER_MM = 300 / 25.4; // 300 dpi
/** Every card carries the tear-off activation strip, so the height is constant. (The argument is kept for older callers.) */
export const stickerHeightMm = (_hasCode?: boolean) => STICKER_MM.top + STICKER_MM.strip; // eslint-disable-line @typescript-eslint/no-unused-vars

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

  roundRect(ctx, 0, 0, W, H, mm(4)); ctx.clip();
  ctx.fillStyle = "#FFFFFF"; ctx.fillRect(0, 0, W, H);

  // --- top card (dark green)
  ctx.fillStyle = "#123C32"; ctx.fillRect(0, 0, W, mm(STICKER_MM.top));

  // logo mark + name, centred at the top (same mark as the website)
  const logoSize = mm(7.4), gap = mm(2.2), name = "QRwith";
  ctx.textBaseline = "middle"; ctx.font = `700 ${mm(4.8)}px ${FONT}`;
  const nameW = ctx.measureText(name).width;
  const groupX = (W - (logoSize + gap + nameW)) / 2, headY = mm(3.2);
  drawLogoMark(ctx, groupX, headY, logoSize);
  ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "left";
  ctx.fillText(name, groupX + logoSize + gap, headY + logoSize / 2 + mm(0.1));

  ctx.textAlign = "center";
  ctx.fillStyle = "#B8DDAE"; ctx.font = `600 ${mm(3)}px ${FONT}`; ctx.fillText("Ulaşmak için kodu tarayın", W / 2, mm(14.3));

  // large white square QR card: nearly the full width of the sticker (the sticker itself keeps its size)
  const card = mm(46), cx = (W - card) / 2, cy = mm(16.6);
  ctx.fillStyle = "#FFFFFF"; roundRect(ctx, cx, cy, card, card, mm(3)); ctx.fill();
  const qr = QRCode.create(input.url, { errorCorrectionLevel: "M" });
  const n = qr.modules.size, quiet = 1; // the white card around the code already provides the quiet zone
  const area = card - mm(2.6) * 2;
  const mod = area / (n + quiet * 2);
  const ox = cx + (card - mod * n) / 2, oy = cy + (card - mod * n) / 2;
  ctx.fillStyle = "#123C32";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.modules.get(r, c)) ctx.fillRect(Math.floor(ox + c * mod), Math.floor(oy + r * mod), Math.ceil(mod), Math.ceil(mod));

  // serial number: one block, "#" prefix, so it is not mistaken for the activation code
  ctx.fillStyle = "#B8DDAE"; ctx.font = `700 ${mm(2.6)}px ${MONO}`; ctx.fillText(formatSerial(input.token), W / 2, mm(64.4));

  // --- tear-off strip with activation code (always drawn)
  {
    const top = mm(STICKER_MM.top);
    ctx.fillStyle = "#DDF3E9"; ctx.fillRect(0, top, W, H - top);
    ctx.strokeStyle = "#168B62"; ctx.lineWidth = mm(0.35); ctx.setLineDash([mm(1.4), mm(1)]);
    ctx.beginPath(); ctx.moveTo(mm(3), top); ctx.lineTo(W - mm(3), top); ctx.stroke(); ctx.setLineDash([]);

    ctx.fillStyle = "#123C32";
    ctx.font = `700 ${mm(2.2)}px ${FONT}`;
    ctx.fillText("AKTİVASYON KODU", W / 2, mm(74.3));
    const shown = input.code ?? MASKED_CODE;
    ctx.fillStyle = input.code ? "#123C32" : "rgba(18,60,50,.45)";
    fitText(ctx, shown, (px) => `700 ${px}px ${MONO}`, mm(4.6), mm(54));
    ctx.fillText(shown, W / 2, mm(79.6));
    ctx.fillStyle = "#202722";
    const note = "Bu kısmı aktif ettikten sonra koparıp atınız";
    fitText(ctx, note, (px) => `italic 500 ${px}px ${FONT}`, mm(2.5), mm(54));
    ctx.fillText(note, W / 2, mm(84.6));
  }

  ctx.strokeStyle = "#B8DDAE"; ctx.lineWidth = mm(0.4); roundRect(ctx, 0, 0, W, H, mm(4)); ctx.stroke();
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
