import { beforeEach, describe, expect, it, vi } from "vitest";

type Op = { op: string; path: string; data?: Record<string, unknown>; merge?: boolean };
const batches: Op[][] = [];
const queue: { docs: { id: string; data: () => Record<string, unknown>; ref: { path: string } }[] }[] = [];
const queries: { col: string; where: unknown[]; lim?: number; after?: unknown }[] = [];
const mkRef = (p: string) => ({ path: p, firestore: "db" });
const denied = new Set<string>(); let denyCode = "permission-denied"; const calls: string[] = [];
vi.mock("firebase/firestore", () => ({
  writeBatch: () => { const ops: Op[] = []; return {
    set: (r: { path: string }, data: Record<string, unknown>, o?: { merge?: boolean }) => ops.push({ op: "set", path: r.path, data, merge: !!o?.merge }),
    update: (r: { path: string }, data: Record<string, unknown>) => ops.push({ op: "update", path: r.path, data }),
    delete: (r: { path: string }) => ops.push({ op: "delete", path: r.path }),
    commit: async () => { batches.push(ops); },
  }; },
  serverTimestamp: () => "TS", addDoc: async () => ({ id: "x" }), getDoc: async () => ({ exists: () => false }),
  getDocs: async (q: unknown) => { queries.push(q as never); return queue.shift() ?? { docs: [] }; },
  getCountFromServer: async () => ({ data: () => ({ count: 7 }) }),
  documentId: () => "__name__", startAfter: (d: unknown) => ({ after: d }),
  setDoc: async (r: { path: string }) => { if (denied.has(r.path.split("/")[0])) throw Object.assign(new Error("denied"), { code: "permission-denied" }); },
  deleteDoc: async (r: { path: string }) => { calls.push("delete " + r.path); if (denied.has(r.path.split("/")[0])) throw Object.assign(new Error("denied"), { code: denyCode }); },
  query: (c: { path: string }, ...cons: { w?: unknown[]; l?: number; after?: unknown }[]) => ({ col: c.path, where: cons.filter((x) => x.w).map((x) => x.w), lim: cons.find((x) => x.l)?.l, after: cons.find((x) => x.after)?.after }),
  where: (f: string, op: string, v: unknown) => ({ w: [f, op, v] }), limit: (l: number) => ({ l }), orderBy: () => ({}),
}));
vi.mock("@/lib/firestore", () => ({
  col: { qrCodes: () => ({ path: "qrCodes" }), activationCodes: () => ({ path: "activationCodes" }), adminNotes: () => ({ path: "adminNotes" }), adminCodes: () => ({ path: "adminCodes" }), auditLogs: () => "audit", users: () => ({ path: "users" }) },
  ref: { qr: (t: string) => mkRef(`qrCodes/${t}`), publicQr: (t: string) => mkRef(`publicQr/${t}`), code: (h: string) => mkRef(`activationCodes/${h}`), note: (t: string) => mkRef(`adminNotes/${t}`), adminCode: (t: string) => mkRef(`adminCodes/${t}`), user: (u: string) => mkRef(`users/${u}`) },
}));
vi.mock("@/lib/qr-service", () => ({ getPublicQr: async () => null }));

import { adminResetToUnclaimed, adminUpdateProfile, checkRules, deleteAllQrs, deleteQrs, generateBatch, isKept, listAllQrs, reissueActivationCodes, revokeActivationCode, setProtected } from "@/lib/admin-service";
import { hashCode } from "@/lib/token";
import type { QrRecord } from "@/types";

const rec = (o: Partial<QrRecord> & { token: string }): QrRecord => ({ ownerId: null, status: "unclaimed", activationHash: "OLD_" + o.token, batchId: "b", pendingTransferHash: null, createdAt: null, activatedAt: null, updatedAt: null, ...o });
const flat = () => batches.flat();
beforeEach(() => { batches.length = 0; queue.length = 0; queries.length = 0; denied.clear(); calls.length = 0; denyCode = "permission-denied"; });

describe("reissueActivationCodes", () => {
  it("revokes the old code, creates a hashed new one, returns plain codes once, and ignores non-unclaimed QRs", async () => {
    const items = await reissueActivationCodes([rec({ token: "AAAAAAAAAAAA" }), rec({ token: "BBBBBBBBBBBB", status: "active", ownerId: "u1" })], "admin");
    expect(items).toHaveLength(1); expect(items[0].token).toBe("AAAAAAAAAAAA");
    expect(items[0].code).toMatch(/^[A-Z0-9]{4}( [A-Z0-9]{4}){3}$/);
    const ops = flat();
    expect(ops.find((o) => o.path === "activationCodes/OLD_AAAAAAAAAAAA")).toMatchObject({ op: "set", merge: true, data: { revoked: true } });
    const newHash = await hashCode(items[0].code);
    expect(ops.find((o) => o.path === `activationCodes/${newHash}`)!.data).toMatchObject({ kind: "activation", qrToken: "AAAAAAAAAAAA", used: false, revoked: false });
    expect(ops.find((o) => o.path === "qrCodes/AAAAAAAAAAAA")!.data).toMatchObject({ activationHash: newHash, codeRevoked: false });
    // the plain code is written ONLY to the admin-only copy (never to activationCodes / qrCodes / publicQr)
    expect(ops.find((o) => o.path === "adminCodes/AAAAAAAAAAAA")).toMatchObject({ op: "set", data: { code: items[0].code, hash: newHash, updatedBy: "admin" } });
    expect(JSON.stringify(ops.filter((o) => !o.path.startsWith("adminCodes/")))).not.toContain(items[0].code);
    expect(ops.some((o) => o.path.includes("BBBBBBBBBBBB"))).toBe(false);
  });
  it("works in batches of 100 QRs (4 writes each stays below the 500-write limit)", async () => {
    const many = Array.from({ length: 151 }, (_, i) => rec({ token: String(i).padStart(12, "A") }));
    expect(await reissueActivationCodes(many, "admin")).toHaveLength(151);
    expect(batches).toHaveLength(2); expect(Math.max(...batches.map((b) => b.length))).toBeLessThanOrEqual(450);
    expect(batches[0]).toHaveLength(400);
  });
});

describe("adminResetToUnclaimed", () => {
  it("erases owner + WhatsApp data, cancels a pending transfer, issues a fresh code", async () => {
    const r = rec({ token: "AAAAAAAAAAAA", status: "active", ownerId: "u1", activationHash: "USED", pendingTransferHash: "PEND" });
    const code = await adminResetToUnclaimed(r, "admin");
    const ops = flat(); const h = await hashCode(code);
    expect(ops.find((o) => o.path === "qrCodes/AAAAAAAAAAAA")!.data).toMatchObject({ ownerId: null, status: "unclaimed", activatedAt: null, pendingTransferHash: null, claimedWithHash: null, activationHash: h, codeRevoked: false });
    expect(ops.find((o) => o.path === "publicQr/AAAAAAAAAAAA")!.data).toMatchObject({ status: "unclaimed", whatsappUsername: null, whatsappLink: null, displayName: null, vehicleNickname: null, description: null });
    expect(ops.find((o) => o.path === "activationCodes/PEND")).toMatchObject({ data: { revoked: true } });
    expect(ops.find((o) => o.path === `activationCodes/${h}`)!.data).toMatchObject({ used: false, revoked: false });
    expect(ops.find((o) => o.path === "adminCodes/AAAAAAAAAAAA")).toMatchObject({ op: "set", data: { code, hash: h } });
  });
});

describe("generateBatch keeps an admin-only readable copy of every new code", () => {
  it("writes adminCodes/{token} = { code, hash } next to the hashed activationCodes record", async () => {
    const { items } = await generateBatch(10, "admin");
    const ops = flat();
    expect(ops).toHaveLength(40); // 4 writes per QR, below the 500 limit even for 100 QRs
    for (const it of items) {
      const h = await hashCode(it.code);
      expect(ops.find((o) => o.path === `adminCodes/${it.token}`)).toMatchObject({ op: "set", data: { code: it.code, hash: h } });
      expect(ops.find((o) => o.path === `qrCodes/${it.token}`)!.data).toMatchObject({ activationHash: h });
      expect(JSON.stringify(ops.filter((o) => o.path === `publicQr/${it.token}` || o.path === `qrCodes/${it.token}` || o.path.startsWith("activationCodes/")))).not.toContain(it.code);
    }
  });
  it("100 QRs fit in one atomic batch (400 writes)", async () => {
    await generateBatch(100, "admin");
    expect(batches).toHaveLength(1); expect(batches[0].length).toBe(400);
  });
});

describe("revokeActivationCode and the readable copy", () => {
  it("issuing a replacement stores the new readable code", async () => {
    const code = await revokeActivationCode("AAAAAAAAAAAA", "OLDHASH", "admin", true);
    const h = await hashCode(code!);
    expect(flat().find((o) => o.path === "adminCodes/AAAAAAAAAAAA")).toMatchObject({ op: "set", data: { code, hash: h } });
  });
  it("revoking without a replacement removes the readable copy (a revoked code is not shown)", async () => {
    expect(await revokeActivationCode("AAAAAAAAAAAA", "OLDHASH", "admin", false)).toBeNull();
    expect(flat().find((o) => o.path === "adminCodes/AAAAAAAAAAAA")).toEqual({ op: "delete", path: "adminCodes/AAAAAAAAAAAA" });
  });
});

describe("adminUpdateProfile", () => {
  it("applies the same validation as owners and rejects phone-number links", async () => {
    await expect(adminUpdateProfile("T", { username: "1bad", link: "" })).rejects.toThrow(/start with a letter/);
    await expect(adminUpdateProfile("T", { username: "furkan34", link: "https://wa.me/905551234567" })).rejects.toThrow(/phone number/);
    expect(batches).toHaveLength(0);
    await adminUpdateProfile("T", { username: "@Furkan34", link: "" });
    expect(flat().find((o) => o.path === "publicQr/T")!.data).toMatchObject({ whatsappUsername: "furkan34", whatsappLink: null });
  });
  it("without a link argument only the username changes (a stored link is left alone)", async () => {
    await adminUpdateProfile("T", { username: "newname" });
    const d = flat().find((o) => o.path === "publicQr/T")!.data!;
    expect(d.whatsappUsername).toBe("newname"); expect("whatsappLink" in d).toBe(false);
  });
});

describe("deleteQrs", () => {
  it("removes qr, public profile, admin note, admin code copy and EVERY related code (queried + recorded hashes)", async () => {
    queue.push({ docs: [{ id: "QUERIED", data: () => ({}), ref: { path: "activationCodes/QUERIED" } }] });
    const n = await deleteQrs([rec({ token: "AAAAAAAAAAAA", status: "active", ownerId: "u", activationHash: "H1", pendingTransferHash: "H2", claimedWithHash: "H3" })], "admin");
    expect(n).toBe(1);
    const dels = flat().filter((o) => o.op === "delete").map((o) => o.path).sort();
    expect(dels).toEqual(["activationCodes/H1", "activationCodes/H2", "activationCodes/H3", "activationCodes/QUERIED", "adminCodes/AAAAAAAAAAAA", "adminNotes/AAAAAAAAAAAA", "publicQr/AAAAAAAAAAAA", "qrCodes/AAAAAAAAAAAA"]);
    expect(queries[0]).toMatchObject({ col: "activationCodes", where: [["qrToken", "in", ["AAAAAAAAAAAA"]]] });
  });
  it("uses at most 30 tokens per 'in' query (Firestore limit) and reports progress", async () => {
    const recs = Array.from({ length: 65 }, (_, i) => rec({ token: String(i).padStart(12, "A") }));
    const progress: number[] = [];
    expect(await deleteQrs(recs, "admin", (d) => progress.push(d))).toBe(65);
    expect(queries.map((q) => (q.where[0] as [string, string, string[]])[2].length)).toEqual([30, 30, 5]);
    expect(progress).toEqual([30, 60, 65]);
  });
});

const page = (ids: { id: string; ownerId?: string | null; adminProtected?: boolean }[]) => ({ docs: ids.map((x) => ({ id: x.id, data: () => ({ status: "active", ownerId: x.ownerId ?? null, activationHash: "H" + x.id, adminProtected: x.adminProtected }), ref: { path: "qrCodes/" + x.id } })) });

describe("listAllQrs", () => {
  it("reads every page with a cursor (300 per page), not just the first", async () => {
    const ids = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: String(from + i).padStart(12, "A") }));
    queue.push(page(ids(0, 300)), page(ids(300, 300)), page(ids(600, 5)));
    const all = await listAllQrs();
    expect(all).toHaveLength(605);
    expect(queries).toHaveLength(3);
    expect(queries[0].after).toBeUndefined();
    expect(queries[1].after).toBeTruthy(); expect(queries[2].after).toBeTruthy();
    expect(queries.every((q) => q.lim === 300)).toBe(true);
  });
});

describe("isKept", () => {
  it("spares the admin's own QRs and any QR marked protected, nothing else", () => {
    expect(isKept({ ownerId: "admin1" }, "admin1")).toBe(true);
    expect(isKept({ ownerId: "u9", adminProtected: true }, "admin1")).toBe(true);
    expect(isKept({ ownerId: "u9" }, "admin1")).toBe(false);
    expect(isKept({ ownerId: null }, "admin1")).toBe(false);
  });
});

describe("deleteAllQrs", () => {
  it("without 'keep': deletes every QR, then sweeps leftover codes and notes", async () => {
    queue.push(page([{ id: "AAAAAAAAAAAA" }, { id: "BBBBBBBBBBBB" }]));   // listAllQrs
    queue.push({ docs: [] });                                             // activationCodes 'in' query inside deleteQrs
    queue.push({ docs: [{ id: "ORPHAN", data: () => ({}), ref: { path: "activationCodes/ORPHAN" } }] }, { docs: [] }); // sweep codes
    queue.push({ docs: [{ id: "NOTE", data: () => ({}), ref: { path: "adminNotes/NOTE" } }] }, { docs: [] });          // sweep notes
    queue.push({ docs: [{ id: "CODECOPY", data: () => ({}), ref: { path: "adminCodes/CODECOPY" } }] }, { docs: [] }); // sweep admin code copies
    const r = await deleteAllQrs("admin");
    expect(r).toEqual({ deleted: 2, kept: 0 });
    const dels = flat().filter((o) => o.op === "delete").map((o) => o.path);
    expect(dels).toEqual(expect.arrayContaining(["qrCodes/AAAAAAAAAAAA", "qrCodes/BBBBBBBBBBBB", "publicQr/AAAAAAAAAAAA", "activationCodes/ORPHAN", "adminNotes/NOTE", "adminCodes/CODECOPY"]));
  });
  it("with 'keep': spares the admin's own and protected QRs (and their codes/notes), deletes the rest, does NOT sweep", async () => {
    queue.push(page([{ id: "AAAAAAAAAAAA" }, { id: "MINEMINEMINE", ownerId: "admin" }, { id: "PROTPROTPROT", ownerId: "u7", adminProtected: true }, { id: "BBBBBBBBBBBB", ownerId: "u8" }]));
    queue.push({ docs: [] });
    const r = await deleteAllQrs("admin", undefined, true);
    expect(r).toEqual({ deleted: 2, kept: 2 });
    const dels = flat().filter((o) => o.op === "delete").map((o) => o.path);
    expect(dels).toEqual(expect.arrayContaining(["qrCodes/AAAAAAAAAAAA", "qrCodes/BBBBBBBBBBBB"]));
    expect(dels.some((p) => p.includes("MINEMINEMINE") || p.includes("PROTPROTPROT") || p.includes("HMINEMINEMINE"))).toBe(false);
    expect(queries.filter((q) => q.col === "adminNotes")).toHaveLength(0);          // no sweep when something was kept
    expect(queries.filter((q) => q.col === "activationCodes" && q.lim === 400)).toHaveLength(0);
  });
  it("with 'keep' and nothing to keep it behaves like a full wipe (sweeps)", async () => {
    queue.push(page([{ id: "AAAAAAAAAAAA" }])); queue.push({ docs: [] }); queue.push({ docs: [] }); queue.push({ docs: [] });
    expect(await deleteAllQrs("admin", undefined, true)).toEqual({ deleted: 1, kept: 0 });
    expect(queries.some((q) => q.col === "adminNotes")).toBe(true);
    expect(queries.some((q) => q.col === "adminCodes")).toBe(true);
  });
});

describe("setProtected", () => {
  it("writes only the protection flag (admin-only field) to the private QR record", async () => {
    await setProtected("AAAAAAAAAAAA", true, "admin");
    expect(flat()).toEqual([{ op: "update", path: "qrCodes/AAAAAAAAAAAA", data: { adminProtected: true, updatedAt: "TS" } }]);
  });
});

describe("checkRules (probes the PUBLISHED rules)", () => {
  it("returns an empty list when delete + notes are allowed", async () => { expect(await checkRules()).toEqual([]); });
  it("names exactly the capabilities the published rules refuse", async () => {
    denied.add("qrCodes"); denied.add("adminNotes"); denied.add("adminCodes");
    expect(await checkRules()).toEqual(["delete qrCodes", "write adminNotes", "write adminCodes"]);
    expect(calls.every((c) => c.includes("RULESPROBE00"))).toBe(true); // only a dummy id is ever touched
  });
  it("a non-permission failure (e.g. offline) is not misreported as outdated rules", async () => {
    denied.add("publicQr"); denyCode = "unavailable";
    await expect(checkRules()).rejects.toMatchObject({ code: "unavailable" });
  });
});
