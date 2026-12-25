import { describe, expect, it } from "vitest";
import { generatedRows, inventoryRows, EXPORT_HEADER } from "@/lib/export";
import { toCsv } from "@/lib/utils";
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
