import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAYOUT, SHEET, SHEET_MARGIN_X, SHEET_MARGIN_Y, SHEET_PER_PAGE, STICKER_H_MM, STICKER_MM, sheetCell } from "@/lib/sticker-layout";

describe("A4 sheet: 3 x 3 cards with gaps", () => {
  it("is 9 cards per page of 60 x 92 mm", () => {
    expect(SHEET_PER_PAGE).toBe(9); expect(STICKER_MM.w).toBe(60); expect(STICKER_H_MM).toBe(92);
  });
  it("everything fits: centred, margins at least 6 mm, gaps 6 mm between columns and 4 mm between rows", () => {
    expect(SHEET_MARGIN_X).toBe(9); expect(SHEET_MARGIN_Y).toBe(6.5);
    expect(SHEET_MARGIN_X).toBeGreaterThanOrEqual(6); expect(SHEET_MARGIN_Y).toBeGreaterThanOrEqual(6);
    const last = sheetCell(8);
    expect(last.x + STICKER_MM.w + SHEET_MARGIN_X).toBe(SHEET.pageW);   // right margin equals the left one
    expect(last.y + STICKER_H_MM + SHEET_MARGIN_Y).toBe(SHEET.pageH);   // bottom margin equals the top one
  });
  it("cards never touch or overlap, bleed included", () => {
    const cells = Array.from({ length: 9 }, (_, i) => sheetCell(i)), b = SHEET.bleed;
    for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
      const a = cells[i], c = cells[j];
      const dx = Math.abs(a.x - c.x) - STICKER_MM.w - 2 * b, dy = Math.abs(a.y - c.y) - STICKER_H_MM - 2 * b;
      expect(Math.max(dx, dy), `${i}/${j}`).toBeGreaterThan(0.5);        // at least half a millimetre of clear paper between neighbours' artwork
    }
    expect(SHEET.gapX - 2 * b).toBeGreaterThanOrEqual(1); expect(SHEET.gapY - 2 * b).toBeGreaterThanOrEqual(1);
    for (const c of cells) { expect(c.x - b).toBeGreaterThan(5); expect(c.y - b).toBeGreaterThan(4.5); expect(c.x + STICKER_MM.w + b).toBeLessThan(SHEET.pageW - 5); expect(c.y + STICKER_H_MM + b).toBeLessThan(SHEET.pageH - 4.5); }
  });
  it("cells are in reading order: left to right, then the next row", () => {
    expect(sheetCell(0)).toEqual({ x: 9, y: 6.5 }); expect(sheetCell(1).x).toBe(75); expect(sheetCell(2).x).toBe(141);
    expect(sheetCell(3)).toEqual({ x: 9, y: 102.5 }); expect(sheetCell(8)).toEqual({ x: 141, y: 198.5 });
  });
  it("the strip is tall enough for its three texts and the rounded corners: label, code and note stay inside it", () => {
    const S = LAYOUT.strip;
    expect(S.label.dy).toBeGreaterThanOrEqual(4); expect(S.note.dy).toBeLessThanOrEqual(STICKER_MM.strip - 3);
    expect(S.code.dy).toBeGreaterThan(S.label.dy); expect(S.note.dy).toBeGreaterThan(S.code.dy);
    expect(LAYOUT.serial.y + 1.3 + 5).toBeLessThanOrEqual(STICKER_MM.top);            // 5 mm of dark green between the serial and the tear line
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
