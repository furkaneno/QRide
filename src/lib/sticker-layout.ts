/**
 * ONE place for the card's measurements (millimetres, y measured from the top of the card). The raster card (sticker.ts: PNG
 * for screen / office printer) and the vector card (sticker-vector.ts: PDF for the print shop) both read it, so they always agree.
 *
 * The card is TWO rounded pieces that touch along the tear line: the dark green top piece (QR) and the light green tear-off
 * strip (activation code, thrown away after activation, so it is as small as it can be). Each piece has four rounded
 * corners, so the corners where they meet leave small notches.
 * 46 x 68 mm in total (55.5 + 12.5) so that 4 x 4 = 16 cards fit an A4 sheet with gaps.
 */
export const STICKER_MM = { w: 46, top: 55.5, strip: 12.5 } as const;
export const STICKER_H_MM = STICKER_MM.top + STICKER_MM.strip; // 68

export const LAYOUT = {
  /** corner radius of both pieces */
  corner: 3,
  logo: { size: 5, gap: 1.6, y: 2, nameSize: 3.6, nameDy: 0.1 },
  caption: { y: 9.3, size: 2.5 },
  /** the QR card is almost as wide as the frame (4 mm each side) */
  qr: { card: 37.9, y: 11.5, radius: 2.4, pad: 2, quiet: 1 },
  serial: { y: 52.2, size: 2.1 },
  /** dashed tear line: runs along the flat part where the two pieces touch (between the rounded corners) */
  tear: { inset: 4, width: 0.3, dash: [1.2, 0.9] as const },
  /** Strip texts, measured from the tear line downwards. */
  strip: { label: { dy: 3.3, size: 1.7 }, code: { dy: 7, size: 3.5, maxW: 40.5 }, note: { dy: 10.4, size: 1.9, maxW: 41 } },
} as const;

export const COLORS = {
  dark: "#123C32", light: "#DDF3E9", mint: "#B8DDAE", white: "#FFFFFF", brand: "#168B62", ink: "#202722",
  codeMasked: "#6F8A82", // the masked placeholder (the raster card draws the dark green at 45 % opacity)
} as const;

/**
 * A4 print sheet: 4 columns x 4 rows = 16 cards per page, centred, 4 mm gaps between the cards for cutting and margins of 7 mm
 * left/right and 6.5 mm top/bottom (all above 6.35 mm = 0.25 in, the margin even office printers can print inside).
 */
export const SHEET = {
  pageW: 210, pageH: 297, cols: 4, rows: 4, gapX: 4, gapY: 4,
  /** extra artwork around every card (outside the cut line); smaller than half of the smallest gap so neighbours never touch */
  bleed: 1.5,
} as const;
export const SHEET_PER_PAGE = SHEET.cols * SHEET.rows;
export const SHEET_MARGIN_X = (SHEET.pageW - (SHEET.cols * STICKER_MM.w + (SHEET.cols - 1) * SHEET.gapX)) / 2; // 7 mm
export const SHEET_MARGIN_Y = (SHEET.pageH - (SHEET.rows * STICKER_H_MM + (SHEET.rows - 1) * SHEET.gapY)) / 2; // 6.5 mm

/** Top-left corner (mm, on the page) of the i-th card of a page. */
export function sheetCell(i: number): { x: number; y: number } {
  const col = i % SHEET.cols, row = Math.floor(i / SHEET.cols);
  return { x: SHEET_MARGIN_X + col * (STICKER_MM.w + SHEET.gapX), y: SHEET_MARGIN_Y + row * (STICKER_H_MM + SHEET.gapY) };
}
