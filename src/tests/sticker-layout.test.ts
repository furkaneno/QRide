import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAYOUT, SHEET, SHEET_MARGIN_X, SHEET_MARGIN_Y, SHEET_PER_PAGE, STICKER_H_MM, STICKER_MM, sheetCell } from "@/lib/sticker-layout";

describe("A4 sheet: 4 x 4 = 16 cards with gaps", () => {
  it("is 16 cards per page of 46 x 68 mm", () => {
    expect(SHEET_PER_PAGE).toBe(16); expect(SHEET.cols).toBe(4); expect(SHEET.rows).toBe(4);
    expect(STICKER_MM.w).toBe(46); expect(STICKER_H_MM).toBe(68);
  });
  it("the tear-off strip is as small as it can be (12.5 mm) and the QR frame is the biggest part of the card", () => {
    expect(STICKER_MM.strip).toBeLessThanOrEqual(13); expect(STICKER_MM.top).toBeGreaterThan(4 * STICKER_MM.strip);
  });
  it("everything fits: centred, every margin above 6.35 mm (0.25 in: even office printers print inside it), 4 mm gaps for cutting in both directions", () => {
    expect(SHEET_MARGIN_X).toBe(7); expect(SHEET_MARGIN_Y).toBe(6.5);
    expect(SHEET_MARGIN_X).toBeGreaterThan(6.35); expect(SHEET_MARGIN_Y).toBeGreaterThan(6.35);
    const last = sheetCell(SHEET_PER_PAGE - 1);
    expect(last.x + STICKER_MM.w + SHEET_MARGIN_X).toBe(SHEET.pageW);   // right margin equals the left one
    expect(last.y + STICKER_H_MM + SHEET_MARGIN_Y).toBe(SHEET.pageH);   // bottom margin equals the top one
    expect(SHEET.gapX).toBe(4); expect(SHEET.gapY).toBe(4);
  });
  it("cards never touch or overlap, bleed included", () => {
    const n = SHEET_PER_PAGE, cells = Array.from({ length: n }, (_, i) => sheetCell(i)), b = SHEET.bleed;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = cells[i], c = cells[j];
      const dx = Math.abs(a.x - c.x) - STICKER_MM.w - 2 * b, dy = Math.abs(a.y - c.y) - STICKER_H_MM - 2 * b;
      expect(Math.max(dx, dy), `${i}/${j}`).toBeGreaterThan(0.5);        // at least half a millimetre of clear paper between neighbours' artwork
    }
    expect(SHEET.gapX - 2 * b).toBeGreaterThanOrEqual(1); expect(SHEET.gapY - 2 * b).toBeGreaterThanOrEqual(1);
    for (const c of cells) { expect(c.x - b).toBeGreaterThan(5); expect(c.y - b).toBeGreaterThan(4.5); expect(c.x + STICKER_MM.w + b).toBeLessThan(SHEET.pageW - 5); expect(c.y + STICKER_H_MM + b).toBeLessThan(SHEET.pageH - 4.5); }
  });
  it("cells are in reading order: left to right, then the next row", () => {
    expect(sheetCell(0)).toEqual({ x: 7, y: 6.5 }); expect(sheetCell(1).x).toBe(57); expect(sheetCell(2).x).toBe(107); expect(sheetCell(3).x).toBe(157);
    expect(sheetCell(4)).toEqual({ x: 7, y: 78.5 }); expect(sheetCell(15)).toEqual({ x: 157, y: 222.5 });
  });
  it("texts stay inside their pieces: strip texts below the tear line, serial above it, QR card inside the dark piece", () => {
    const S = LAYOUT.strip;
    expect(S.label.dy).toBeGreaterThanOrEqual(3); expect(S.note.dy).toBeLessThanOrEqual(STICKER_MM.strip - 2);
    expect(S.code.dy).toBeGreaterThan(S.label.dy); expect(S.note.dy).toBeGreaterThan(S.code.dy);
    expect(S.code.maxW).toBeLessThan(STICKER_MM.w - 2 * LAYOUT.corner + 3);
    expect(LAYOUT.serial.y + 1.1 + 2).toBeLessThanOrEqual(STICKER_MM.top);            // 2 mm of dark green under the serial
    expect(LAYOUT.qr.y + LAYOUT.qr.card).toBeLessThan(LAYOUT.serial.y - 1);           // QR card ends above the serial
    expect(LAYOUT.tear.inset).toBeGreaterThanOrEqual(LAYOUT.corner);                   // the dashed line runs only along the flat part between the rounded corners
  });
  it("the browser-print CSS uses exactly the same numbers as the PDF", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toMatch(/@page \{ size: A4; margin: 0; \}/);
    const row = css.match(/\.print-page \{([^}]*)\}/)![1];
    expect(row).toContain(`grid-template-columns: repeat(${SHEET.cols}, ${STICKER_MM.w}mm)`);
    expect(row).toContain(`column-gap: ${SHEET.gapX}mm`); expect(row).toContain(`row-gap: ${SHEET.gapY}mm`);
    expect(row).toContain(`width: ${SHEET.pageW}mm`); expect(row).toContain(`height: ${SHEET.pageH}mm`);
    expect(row).toContain(`padding: ${SHEET_MARGIN_Y}mm ${SHEET_MARGIN_X}mm`);
    expect(css).toMatch(new RegExp(`\\.print-page img \\{[^}]*width: ${STICKER_MM.w}mm`));
  });
});
