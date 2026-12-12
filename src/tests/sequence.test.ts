import { describe, expect, it } from "vitest";
import { parseRange, rangeLabel, withSequence } from "@/lib/sequence";
import { matchesQuery } from "@/lib/serial";
import type { QrRecord } from "@/types";

const ts = (iso: string) => ({ toDate: () => new Date(iso) }) as unknown as QrRecord["createdAt"];
const rec = (token: string, at: string | null): QrRecord => ({ token, ownerId: null, status: "unclaimed", activationHash: "h", batchId: "b", pendingTransferHash: null, createdAt: at ? ts(at) : null, activatedAt: null, updatedAt: null });

describe("running number (No.)", () => {
  it("starts at 1 for the OLDEST QR and counts up in creation order", () => {
    const seq = withSequence([rec("CCC", "2026-12-03T10:00:00"), rec("AAA", "2026-12-01T10:00:00"), rec("BBB", "2026-12-02T10:00:00")]);
    expect(seq.map((x) => [x.no, x.r.token])).toEqual([[1, "AAA"], [2, "BBB"], [3, "CCC"]]);
  });
  it("a batch shares one timestamp: ties are broken by token so numbers are stable between reloads", () => {
    const same = "2026-12-01T10:00:00";
    const a = withSequence([rec("ZZZ", same), rec("AAA", same), rec("MMM", same)]);
    const b = withSequence([rec("MMM", same), rec("ZZZ", same), rec("AAA", same)]);
    expect(a.map((x) => x.r.token)).toEqual(["AAA", "MMM", "ZZZ"]);
    expect(b.map((x) => [x.no, x.r.token])).toEqual(a.map((x) => [x.no, x.r.token]));
  });
  it("a QR whose timestamp is still pending sorts first rather than crashing", () => {
    expect(withSequence([rec("BBB", "2026-12-01T10:00:00"), rec("AAA", null)]).map((x) => x.r.token)).toEqual(["AAA", "BBB"]);
  });
  it("search by number: a plain number also finds that running number, '#' text still finds serials", () => {
    expect(matchesQuery("UNYCSBAQPL94", 51, "51")).toBe(true);
    expect(matchesQuery("UNYCSBAQPL94", 51, " 51 ")).toBe(true);
    expect(matchesQuery("UNYCSBAQPL94", 51, "52")).toBe(false);
    expect(matchesQuery("UNYCSBAQPL94", 51, "#UNYC")).toBe(true);
    expect(matchesQuery("UNYCSBAQPL94", 51, "")).toBe(true);
  });
});

describe("number range for PDF / print", () => {
  it("start only: from that number to the LAST QR", () => {
    const r = parseRange("51", "", 200);
    expect(r).toMatchObject({ ok: true, from: 51, to: 200, count: 150, toLast: true, clamped: false });
    if (r.ok) expect(rangeLabel(r)).toBe("51 – Last");
  });
  it("start and end: only that slice, inclusive", () => {
    const r = parseRange("51", "200", 500);
    expect(r).toMatchObject({ ok: true, from: 51, to: 200, count: 150, toLast: false });
    if (r.ok) expect(rangeLabel(r)).toBe("51 – 200");
    expect(parseRange("7", "7", 10)).toMatchObject({ ok: true, count: 1 });
    expect(parseRange("1", "10", 10)).toMatchObject({ ok: true, count: 10 });
  });
  it("accepts the words last / son / to last for the end", () => {
    for (const w of ["last", "SON", "to last"]) expect(parseRange("3", w, 9)).toMatchObject({ ok: true, to: 9, toLast: true, count: 7 });
  });
  it("an end beyond the last number is clamped and says so", () => {
    expect(parseRange("5", "999", 12)).toMatchObject({ ok: true, to: 12, count: 8, clamped: true, toLast: false });
  });
  it.each([
    ["", "", 10, /enter a start number/i],
    ["abc", "", 10, /whole number/i],
    ["-3", "", 10, /whole number/i],
    ["1.5", "", 10, /whole number/i],
    ["0", "", 10, /1 or higher/i],
    ["11", "", 10, /beyond the last number \(10\)/i],
    ["5", "x", 10, /whole number, or empty/i],
    ["8", "3", 10, /same as or higher/i],
    ["1", "", 0, /no QR codes yet/i],
  ])("rejects start=%j end=%j total=%d with a clear message", (s, e, total, re) => {
    const r = parseRange(s, e, total);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(re);
  });
});
