import { describe, expect, it } from "vitest";
import { generatedRows, inventoryRows, EXPORT_HEADER } from "@/lib/export";
import { toCsv } from "@/lib/utils";
import { layoutStickers } from "@/lib/sticker-pdf";
import { stickerHeightMm } from "@/lib/sticker";
import type { QrRecord } from "@/types";

const ts = (iso: string) => ({ toDate: () => new Date(iso) }) as unknown as QrRecord["createdAt"];
const rec = (o: Partial<QrRecord>): QrRecord => ({ token: "A8X92KB7Y3MN", ownerId: null, status: "unclaimed", activationHash: "h", batchId: "b_1", pendingTransferHash: null, createdAt: ts("2026-12-07T10:00:00"), activatedAt: null, updatedAt: null, ...o });

describe("Excel CSV", () => {
  const rows = generatedRows([{ token: "A8X92KB7Y3MN", code: "ABCD EFGH JKMN PQRS" }], "b_1", new Date("2026-12-07T10:00:00"));
  const csv = toCsv(rows, { excel: true });
  it("uses the seven required columns in order", () => {
    expect([...EXPORT_HEADER]).toEqual(["token", "activation_code", "status", "url", "batch", "created", "activated"]);
    expect(rows[0]).toEqual([...EXPORT_HEADER]);
  });
  it("starts with an Excel separator hint and uses ';' so Excel splits columns in any locale", () => {
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("sep=;");
    expect(lines[1]).toBe('"token";"activation_code";"status";"url";"batch";"created";"activated"');
    expect(lines[2].split('";"')).toHaveLength(7);
    expect(lines[2]).toContain('"ABCD EFGH JKMN PQRS"');
  });
  it("neutralises formula injection and scientific-notation lookalike tokens", () => {
    expect(toCsv([["=HYPERLINK(1)", "23E456789"]], { excel: true })).toContain(`"'=HYPERLINK(1)";="23E456789"`);
  });
  it("escapes quotes and keeps Turkish characters", () => {
    expect(toCsv([['a"b', "ığüşöç İ"]], { excel: true })).toContain('"a""b";"ığüşöç İ"');
  });
  it("inventory export leaves activation_code empty (codes are never stored)", () => {
    const r = inventoryRows([rec({}), rec({ token: "B7Y3MNA8X92K", status: "active", ownerId: "u", activatedAt: ts("2026-12-08T09:30:00") })]);
    expect(r[1][1]).toBe("");
    expect(r[2].slice(2, 3)).toEqual(["active"]);
    expect(r[2][3]).toMatch(/\/q\/B7Y3MNA8X92K$/);
    expect(r[2][6]).toBe("2026-12-08 09:30:00");
  });
});

describe("sticker PDF layout", () => {
  it("puts 3 columns x 3 rows = 9 stickers per A4 page for 88 mm tall stickers", () => {
    const pos = layoutStickers(100, stickerHeightMm(true));
    expect(stickerHeightMm(true)).toBe(88);
    expect(pos[8].page).toBe(0); expect(pos[9].page).toBe(1);
    expect(Math.max(...pos.map((p) => p.page)) + 1).toBe(12); // ceil(100/9)
  });
  it("keeps every sticker inside the A4 printable area and never overlapping", () => {
    for (const h of [66, 88]) {
      const pos = layoutStickers(100, h);
      for (const p of pos) { expect(p.x).toBeGreaterThanOrEqual(10 - 1e-9); expect(p.x + 60).toBeLessThanOrEqual(200 + 1e-9); expect(p.y).toBeGreaterThanOrEqual(10); expect(p.y + h).toBeLessThanOrEqual(287 + 1e-9); }
      const keys = new Set(pos.map((p) => `${p.page}:${p.x}:${p.y}`));
      expect(keys.size).toBe(100);
    }
  });
});

import { unzipSync, strFromU8 } from "fflate";
import { buildXlsx } from "@/lib/xlsx";

describe("xlsx export", () => {
  const rows = generatedRows([{ token: "23E456789234", code: "ABCD EFGH JKMN PQRS" }, { token: "B7Y3MNA8X92K", code: "WXYZ 2345 6789 ABCD" }], "b_ğü&<>", new Date("2026-12-08T11:05:09"));
  const files = unzipSync(buildXlsx(rows));
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  it("is a valid OOXML package with the required parts", () => {
    for (const f of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "xl/worksheets/sheet1.xml"]) expect(files[f]).toBeTruthy();
  });
  it("writes seven separate columns (A..G) with a header row and keeps tokens as text", () => {
    expect(sheet).toContain('r="A1"'); expect(sheet).toContain('r="G1"'); expect(sheet).not.toContain('r="H1"');
    expect(sheet).toMatch(/<c r="A2" t="inlineStr"><is><t xml:space="preserve">23E456789234<\/t>/);
    expect(sheet.match(/<row /g)).toHaveLength(3);
  });
  it("escapes XML special characters and keeps Turkish text", () => {
    expect(sheet).toContain("b_ğü&amp;&lt;&gt;");
  });
});

import { siteUrlProblem } from "@/lib/utils";
describe("printed-QR base URL guard", () => {
  it.each([["http://localhost:3000", "localhost"], ["http://127.0.0.1:3000", "localhost"], ["https://192.168.1.20", "localhost"], ["https://box.local", "localhost"], ["not a url", "localhost"], ["http://qride.example", "insecure"]])("%s -> %s", (u, want) => expect(siteUrlProblem(u)).toBe(want));
  it("accepts a real https domain", () => expect(siteUrlProblem("https://qride.example")).toBeNull());
});
