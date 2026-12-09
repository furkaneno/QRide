import { beforeEach, describe, expect, it, vi } from "vitest";

const ops: { op: string; path: string; data?: Record<string, unknown> }[] = [];
let commitError: unknown = null;
const T0 = "A8X92KB7Y3MN";
let codeDoc: Record<string, unknown> | null = null; // null = missing
let getDocError: unknown = null;
const mkRef = (p: string) => ({ path: p, firestore: "db" });
vi.mock("firebase/firestore", () => ({
  getDoc: async () => { if (getDocError) throw getDocError; return { exists: () => codeDoc !== null, data: () => codeDoc }; },
  writeBatch: () => ({
    update: (r: { path: string }, data: Record<string, unknown>) => ops.push({ op: "update", path: r.path, data }),
    set: (r: { path: string }, data: Record<string, unknown>) => ops.push({ op: "set", path: r.path, data }),
    delete: (r: { path: string }) => ops.push({ op: "delete", path: r.path }),
    commit: async () => { if (commitError) throw commitError; },
  }),
  serverTimestamp: () => "SERVER_TS",
  addDoc: async () => undefined,
  Timestamp: { fromDate: (d: Date) => ({ date: d }) },
}));
vi.mock("@/lib/firestore", () => ({
  col: { auditLogs: () => "auditLogs" },
  ref: { qr: (t: string) => mkRef(`qrCodes/${t}`), publicQr: (t: string) => mkRef(`publicQr/${t}`), code: (h: string) => mkRef(`activationCodes/${h}`) },
}));

import { ActivationError, cancelTransfer, claimQr, startTransfer } from "@/lib/activation-service";
import { generateActivationCode, hashCode } from "@/lib/token";

const profile = { username: "@Furkan34", link: "", displayName: "", vehicleNickname: "", description: "" };
beforeEach(() => { ops.length = 0; commitError = null; getDocError = null; codeDoc = { kind: "activation", qrToken: T0, used: false, revoked: false, expiresAt: null }; });

describe("claimQr", () => {
  it("writes owner, public profile and marks the hashed code used in ONE batch; never writes the plain code", async () => {
    const code = generateActivationCode();
    await claimQr({ token: T0, code, uid: "u1", profile });
    const hash = await hashCode(code);
    expect(ops.map((o) => `${o.op}:${o.path}`)).toEqual([`update:qrCodes/${T0}`, `set:publicQr/${T0}`, `update:activationCodes/${hash}`]);
    expect(ops[0].data).toMatchObject({ ownerId: "u1", status: "active", claimedWithHash: hash, pendingTransferHash: null });
    expect(ops[1].data).toMatchObject({ whatsappUsername: "furkan34", whatsappLink: null, status: "active" });
    expect(ops[2].data).toMatchObject({ used: true });
    expect(JSON.stringify(ops)).not.toContain(code);
  });
  it("transfer claim overwrites the previous owner's profile completely", async () => {
    await claimQr({ token: T0, code: generateActivationCode(), uid: "u2", profile: { ...profile, displayName: "", vehicleNickname: "" } });
    const pub = ops.find((o) => o.op === "set")!.data!;
    expect(pub).toMatchObject({ displayName: null, vehicleNickname: null, description: null });
  });
  it.each([["short code", "ABCD"], ["empty", ""]])("rejects %s before touching the database", async (_n, code) => {
    await expect(claimQr({ token: T0, code, uid: "u1", profile })).rejects.toBeInstanceOf(ActivationError);
    expect(ops).toHaveLength(0);
  });
  it("rejects an invalid username and a phone-number link before touching the database", async () => {
    const code = generateActivationCode();
    await expect(claimQr({ token: T0, code, uid: "u", profile: { ...profile, username: "1bad" } })).rejects.toThrow(/start with a letter/);
    await expect(claimQr({ token: T0, code, uid: "u", profile: { ...profile, link: "https://wa.me/905551234567" } })).rejects.toThrow(/phone number/);
    expect(ops).toHaveLength(0);
  });
  it.each(["permission-denied", "not-found"])("maps %s (e.g. a revoked code) to a safe 'denied' error", async (c) => {
    commitError = Object.assign(new Error("raw firebase detail"), { code: c });
    const err = await claimQr({ token: T0, code: generateActivationCode(), uid: "u", profile }).catch((e) => e);
    expect(err).toBeInstanceOf(ActivationError);
    expect(err.kind).toBe("denied");
    expect(err.message).toMatch(/invalid, already used, revoked, expired/);
    expect(err.message).not.toMatch(/raw firebase/);
  });
  it("accepts a code typed with spaces or dashes and hashes it identically", async () => {
    const code = generateActivationCode();
    await claimQr({ token: T0, code: code.replace(/ /g, "-").toLowerCase(), uid: "u", profile });
    expect(ops.at(-1)!.path).toBe(`activationCodes/${await hashCode(code)}`);
  });
  it("lets unknown errors through (caller shows a generic message)", async () => {
    commitError = Object.assign(new Error("x"), { code: "unavailable" });
    await expect(claimQr({ token: T0, code: generateActivationCode(), uid: "u", profile })).rejects.not.toBeInstanceOf(ActivationError);
  });
});

describe("transfer", () => {
  it("startTransfer stores only a hash, replaces any previous code, expires within 7 days", async () => {
    const { code, expires } = await startTransfer("TOK", "u1", "OLDHASH");
    const hash = await hashCode(code);
    expect(ops[0]).toEqual({ op: "delete", path: "activationCodes/OLDHASH" });
    expect(ops.find((o) => o.path === `activationCodes/${hash}`)!.data).toMatchObject({ kind: "transfer", qrToken: "TOK", fromOwner: "u1", used: false });
    expect(ops.find((o) => o.path === "qrCodes/TOK")!.data).toMatchObject({ pendingTransferHash: hash });
    expect(expires.getTime() - Date.now()).toBeLessThanOrEqual(7 * 24 * 3600 * 1000);
    expect(JSON.stringify(ops)).not.toContain(code);
  });
  it("cancelTransfer deletes the code and clears the pending flag", async () => {
    await cancelTransfer("TOK", "H", "u1");
    expect(ops.map((o) => `${o.op}:${o.path}`)).toEqual(["delete:activationCodes/H", "update:qrCodes/TOK"]);
    expect(ops[1].data).toMatchObject({ pendingTransferHash: null });
  });
});

describe("explicit refusal reasons (nothing is written)", () => {
  const go = () => claimQr({ token: T0, code: generateActivationCode(), uid: "u", profile }).then(() => { throw new Error("expected a refusal"); }, (e) => e as ActivationError);
  it.each([
    ["revoked", { revoked: true }, "revoked", /revoked/],
    ["already used", { used: true }, "used", /already been used/],
    ["another QR's code", { qrToken: "B7Y3MNA8X92K" }, "wrong_qr", /different QR/],
    ["expired", { expiresAt: { toMillis: () => Date.now() - 1000 } }, "expired", /expired/],
  ] as const)("%s", async (_n, patch, kind, re) => {
    codeDoc = { ...codeDoc!, ...patch };
    const err = await go();
    expect(err).toBeInstanceOf(ActivationError);
    expect(err.kind).toBe(kind);
    expect(err.message).toMatch(re);
    expect(ops).toHaveLength(0);
  });
  it("a code that does not exist is 'invalid'", async () => {
    codeDoc = null;
    const err = await go();
    expect(err.kind).toBe("invalid");
    expect(ops).toHaveLength(0);
  });
  it("revoked wins over used when both are set", async () => {
    codeDoc = { ...codeDoc!, revoked: true, used: true };
    expect((await go()).kind).toBe("revoked");
  });
  it("if the precheck read is not permitted (older rules), the atomic batch still decides", async () => {
    getDocError = Object.assign(new Error("x"), { code: "permission-denied" });
    await claimQr({ token: T0, code: generateActivationCode(), uid: "u", profile });
    expect(ops).toHaveLength(3);
  });
  it("a network failure on the precheck is not disguised as a bad code", async () => {
    getDocError = Object.assign(new Error("x"), { code: "unavailable" });
    const err = await go();
    expect(err).not.toBeInstanceOf(ActivationError);
    expect(ops).toHaveLength(0);
  });
});
