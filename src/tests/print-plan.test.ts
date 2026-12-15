import { describe, expect, it } from "vitest";
import { planPrint, usableCode } from "@/lib/print-plan";
import type { QrRecord } from "@/types";

const rec = (token: string, status: string, hash: string, extra: Partial<QrRecord> = {}) => ({ token, status, activationHash: hash, ownerId: status === "unclaimed" ? null : "u", ...extra }) as unknown as QrRecord;
const pool = [rec("A", "unclaimed", "h1"), rec("B", "active", "h2"), rec("C", "unclaimed", "h3", { codeRevoked: true }), rec("D", "inactive", "h4"), rec("E", "unclaimed", "h5")];
const copies = new Map([["A", { code: "AA", hash: "h1" }], ["B", { code: "BB", hash: "h2" }], ["C", { code: "CC", hash: "h3" }], ["E", { code: "EE", hash: "STALE" }]]);

describe("print plan", () => {
  it("a copy is usable only when its hash matches the QR's current code and the code is not revoked", () => {
    expect(usableCode(pool[0], copies.get("A"))).toBe("AA");
    expect(usableCode(pool[2], copies.get("C"))).toBeNull(); // revoked
    expect(usableCode(pool[4], copies.get("E"))).toBeNull(); // stale hash
    expect(usableCode(pool[3], undefined)).toBeNull();
  });
  it("unclaimed filter: only not-activated QRs; those without a usable copy need a NEW code", () => {
    const p = planPrint(pool, "unclaimed", copies);
    expect(p.included.map((r) => r.token)).toEqual(["A", "C", "E"]);
    expect(p.skipped).toBe(2); expect(p.unclaimed).toBe(3); expect(p.activated).toBe(0);
    expect([...p.existing]).toEqual([["A", "AA"]]);
    expect(p.needNew.map((r) => r.token)).toEqual(["C", "E"]);
  });
  it("activated filter: never reissues; uses the stored code when there is one", () => {
    const p = planPrint(pool, "activated", copies);
    expect(p.included.map((r) => r.token)).toEqual(["B", "D"]);
    expect([...p.existing]).toEqual([["B", "BB"]]);
    expect(p.needNew).toEqual([]);
  });
  it("all: keeps the given order and counts both kinds", () => {
    const p = planPrint(pool, "all", copies);
    expect(p.included.map((r) => r.token)).toEqual(["A", "B", "C", "D", "E"]);
    expect(p.skipped).toBe(0); expect(p.unclaimed).toBe(3); expect(p.activated).toBe(2);
    expect(p.needNew.map((r) => r.token)).toEqual(["C", "E"]);
  });
  it("without any copies every not-activated QR needs a new code and nothing else changes", () => {
    const p = planPrint(pool, "all", new Map());
    expect(p.needNew.map((r) => r.token)).toEqual(["A", "C", "E"]);
    expect(p.existing.size).toBe(0);
  });
});
