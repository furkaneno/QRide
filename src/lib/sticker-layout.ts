/**
 * ONE place for the card's measurements (millimetres, y measured from the top of the card). The raster card (sticker.ts: PNG
 * for screen / office printer) and the vector card (sticker-vector.ts: PDF for the print shop) both read it, so they always agree.
 *
 * The card is TWO rounded pieces that touch along the tear line: the dark green top piece (QR) and the light green tear-off
 * strip (activation code). Each piece has four rounded corners, so the corners where they meet leave small notches.
 * 60 x 92 mm in total (72.5 + 19.5) so that 3 x 3 cards fit an A4 sheet with gaps.
 */
export const STICKER_MM = { w: 60, top: 72.5, strip: 19.5 } as const;
export const STICKER_H_MM = STICKER_MM.top + STICKER_MM.strip; // 92

export const LAYOUT = {
  /** corner radius of both pieces */
  corner: 4,
  logo: { size: 7.4, gap: 2.2, y: 3.2, nameSize: 4.8, nameDy: 0.1 },
  caption: { y: 14.3, size: 3 },
  qr: { card: 46, y: 16.6, radius: 3, pad: 2.6, quiet: 1 },
  serial: { y: 65.4, size: 2.6 },
  /** dashed tear line: runs along the flat part where the two pieces touch (between the rounded corners) */
  tear: { inset: 5.5, width: 0.35, dash: [1.4, 1] as const },
  /** Strip texts, measured from the tear line downwards. */
  strip: { label: { dy: 5, size: 2.2 }, code: { dy: 10.2, size: 4.6, maxW: 54 }, note: { dy: 15, size: 2.5, maxW: 54 } },
} as const;

export const COLORS = {
  dark: "#123C32", light: "#DDF3E9", mint: "#B8DDAE", white: "#FFFFFF", brand: "#168B62", ink: "#202722",
  codeMasked: "#6F8A82", // the masked placeholder (the raster card draws the dark green at 45 % opacity)
} as const;

/**
 * A4 print sheet: 3 columns x 3 rows = 9 cards per page, centred, with gaps between the cards and wide margins
 * (the print shop cuts along the gaps; office printers cannot print closer than about 4 mm to the edge).
 */
export const SHEET = {
  pageW: 210, pageH: 297, cols: 3, rows: 3, gapX: 6, gapY: 4,
  /** extra artwork around every card (outside the cut line); smaller than half of the smallest gap so neighbours never touch */
  bleed: 1.5,
} as const;
export const SHEET_PER_PAGE = SHEET.cols * SHEET.rows;
export const SHEET_MARGIN_X = (SHEET.pageW - (SHEET.cols * STICKER_MM.w + (SHEET.cols - 1) * SHEET.gapX)) / 2; // 9 mm
export const SHEET_MARGIN_Y = (SHEET.pageH - (SHEET.rows * STICKER_H_MM + (SHEET.rows - 1) * SHEET.gapY)) / 2; // 6.5 mm

/** Top-left corner (mm, on the page) of the i-th card of a page. */
export function sheetCell(i: number): { x: number; y: number } {
  const col = i % SHEET.cols, row = Math.floor(i / SHEET.cols);
  return { x: SHEET_MARGIN_X + col * (STICKER_MM.w + SHEET.gapX), y: SHEET_MARGIN_Y + row * (STICKER_H_MM + SHEET.gapY) };
}
