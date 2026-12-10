import { beforeEach, describe, expect, it, vi } from "vitest";

type Op = { op: string; path: string; data?: Record<string, unknown>; merge?: boolean };
const batches: Op[][] = [];
const queue: { docs: { id: string; data: () => Record<string, unknown>; ref: { path: string } }[] }[] = [];
const queries: { col: string; where: unknown[]; lim?: number }[] = [];
const mkRef = (p: string) => ({ path: p, firestore: "db" });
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
  query: (c: { path: string }, ...cons: { w?: unknown[]; l?: number }[]) => ({ col: c.path, where: cons.filter((x) => x.w).map((x) => x.w), lim: cons.find((x) => x.l)?.l }),
  where: (f: string, op: string, v: unknown) => ({ w: [f, op, v] }), limit: (l: number) => ({ l }), orderBy: () => ({}),
}));
vi.mock("@/lib/firestore", () => ({
  col: { qrCodes: () => ({ path: "qrCodes" }), activationCodes: () => ({ path: "activationCodes" }), adminNotes: () => ({ path: "adminNotes" }), auditLogs: () => "audit", users: () => ({ path: "users" }) },
  ref: { qr: (t: string) => mkRef(`qrCodes/${t}`), publicQr: (t: string) => mkRef(`publicQr/${t}`), code: (h: string) => mkRef(`activationCodes/${h}`), note: (t: string) => mkRef(`adminNotes/${t}`), user: (u: string) => mkRef(`users/${u}`) },
}));
vi.mock("@/lib/qr-service", () => ({ getPublicQr: async () => null }));

import { adminResetToUnclaimed, adminUpdateProfile, deleteAllQrs, deleteQrs, reissueActivationCodes } from "@/lib/admin-service";
import { hashCode } from "@/lib/token";
import type { QrRecord } from "@/types";

const rec = (o: Partial<QrRecord> & { token: string }): QrRecord => ({ ownerId: null, status: "unclaimed", activationHash: "OLD_" + o.token, batchId: "b", pendingTransferHash: null, createdAt: null, activatedAt: null, updatedAt: null, ...o });
const flat = () => batches.flat();
beforeEach(() => { batches.length = 0; queue.length = 0; queries.length = 0; });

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
    expect(JSON.stringify(ops)).not.toContain(items[0].code); // plain code is never written
    expect(ops.some((o) => o.path.includes("BBBBBBBBBBBB"))).toBe(false);
  });
  it("works in batches of 150 QRs (3 writes each stays far below the 500-write limit)", async () => {
    const many = Array.from({ length: 151 }, (_, i) => rec({ token: String(i).padStart(12, "A") }));
    expect(await reissueActivationCodes(many, "admin")).toHaveLength(151);
    expect(batches).toHaveLength(2); expect(Math.max(...batches.map((b) => b.length))).toBeLessThanOrEqual(450);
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
});

describe("deleteQrs", () => {
  it("removes qr, public profile, admin note and EVERY related code (queried + recorded hashes)", async () => {
    queue.push({ docs: [{ id: "QUERIED", data: () => ({}), ref: { path: "activationCodes/QUERIED" } }] });
    const n = await deleteQrs([rec({ token: "AAAAAAAAAAAA", status: "active", ownerId: "u", activationHash: "H1", pendingTransferHash: "H2", claimedWithHash: "H3" })], "admin");
    expect(n).toBe(1);
    const dels = flat().filter((o) => o.op === "delete").map((o) => o.path).sort();
    expect(dels).toEqual(["activationCodes/H1", "activationCodes/H2", "activationCodes/H3", "activationCodes/QUERIED", "adminNotes/AAAAAAAAAAAA", "publicQr/AAAAAAAAAAAA", "qrCodes/AAAAAAAAAAAA"]);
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

describe("deleteAllQrs", () => {
  it("pages through every QR until none are left, then sweeps leftover codes and notes", async () => {
    const page = (ids: string[]) => ({ docs: ids.map((id) => ({ id, data: () => ({ status: "unclaimed", activationHash: "H" + id }), ref: { path: "qrCodes/" + id } })) });
    queue.push(page(["AAAAAAAAAAAA", "BBBBBBBBBBBB"]));   // qrCodes page 1
    queue.push({ docs: [] });                             // activationCodes 'in' query inside deleteQrs
    queue.push({ docs: [] });                             // qrCodes page 2 -> empty -> stop
    queue.push({ docs: [{ id: "ORPHAN", data: () => ({}), ref: { path: "activationCodes/ORPHAN" } }] }); // sweep codes
    queue.push({ docs: [] });
    queue.push({ docs: [{ id: "NOTE", data: () => ({}), ref: { path: "adminNotes/NOTE" } }] });         // sweep notes
    queue.push({ docs: [] });
    const total = await deleteAllQrs("admin");
    expect(total).toBe(2);
    const dels = flat().filter((o) => o.op === "delete").map((o) => o.path);
    expect(dels).toEqual(expect.arrayContaining(["qrCodes/AAAAAAAAAAAA", "qrCodes/BBBBBBBBBBBB", "publicQr/AAAAAAAAAAAA", "activationCodes/ORPHAN", "adminNotes/NOTE"]));
    expect(queries.filter((q) => q.col === "qrCodes").every((q) => q.lim === 150)).toBe(true);
  });
});
