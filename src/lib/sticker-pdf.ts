import { STICKER_MM } from "./sticker";

const PAGE = { w: 210, h: 297 }, MARGIN = 10, GAP = 5, COLS = 3;

/** Pure grid layout, in mm, for `count` stickers of height `hMm` on A4 pages. */
export function layoutStickers(count: number, hMm: number) {
  const rows = Math.max(1, Math.floor((PAGE.h - 2 * MARGIN + GAP) / (hMm + GAP)));
  const perPage = COLS * rows;
  const gridW = COLS * STICKER_MM.w + (COLS - 1) * GAP;
  const x0 = (PAGE.w - gridW) / 2;
  return Array.from({ length: count }, (_, i) => {
    const idx = i % perPage;
    return { page: Math.floor(i / perPage), x: x0 + (idx % COLS) * (STICKER_MM.w + GAP), y: MARGIN + Math.floor(idx / COLS) * (hMm + GAP) };
  });
}

/** Multi-page A4 PDF of rendered sticker PNGs (jsPDF is loaded on demand so it stays out of the main bundle). */
export async function buildStickerPdf(images: string[], hMm: number): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const pos = layoutStickers(images.length, hMm);
  pos.forEach((p, i) => {
    if (i > 0 && p.page !== pos[i - 1].page) doc.addPage();
    doc.addImage(images[i], "PNG", p.x, p.y, STICKER_MM.w, hMm, undefined, "FAST");
  });
  return doc.output("blob");
}
