import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ ops: [] as { op: string; path: string; data: Record<string, unknown> }[], failUpdate: false }));
vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: vi.fn(async () => ({ user: { uid: "u1" } })), updateProfile: vi.fn(async () => undefined),
  sendPasswordResetEmail: vi.fn(), signInWithEmailAndPassword: vi.fn(), signOut: vi.fn(),
}));
vi.mock("firebase/firestore", () => ({
  serverTimestamp: () => "SERVER_TS",
  setDoc: vi.fn(async (r: { path: string }, data: Record<string, unknown>) => { m.ops.push({ op: "set", path: r.path, data }); }),
  updateDoc: vi.fn(async (r: { path: string }, data: Record<string, unknown>) => { if (m.failUpdate) throw Object.assign(new Error("denied"), { code: "permission-denied" }); m.ops.push({ op: "update", path: r.path, data }); }),
}));
vi.mock("@/lib/firebase", () => ({ getFirebaseAuth: () => ({}) }));
vi.mock("@/lib/firestore", () => ({ ref: { user: (uid: string) => ({ path: `users/${uid}` }) } }));
vi.mock("../lib/firebase", () => ({ getFirebaseAuth: () => ({}) }));
vi.mock("../lib/firestore", () => ({ ref: { user: (uid: string) => ({ path: `users/${uid}` }) } }));

import { signUp } from "@/lib/firebase-auth";

beforeEach(() => { m.ops = []; m.failUpdate = false; });

describe("signUp and the recorded consent", () => {
  it("creates users/{uid} exactly as before (only the four allowed fields) and then sets acceptedPoliciesAt", async () => {
    await signUp("a@b.co", "pw123456", "Ayşe", true);
    expect(m.ops[0]).toEqual({ op: "set", path: "users/u1", data: { uid: "u1", displayName: "Ayşe", email: "a@b.co", createdAt: "SERVER_TS" } });
    expect(m.ops[1]).toEqual({ op: "update", path: "users/u1", data: { acceptedPoliciesAt: "SERVER_TS" } });
  });
  it("without consent nothing extra is written", async () => {
    await signUp("a@b.co", "pw123456", "Ayşe");
    expect(m.ops).toHaveLength(1);
  });
  it("if the server rules do not know the field yet, sign-up still succeeds", async () => {
    m.failUpdate = true;
    await expect(signUp("a@b.co", "pw123456", "Ayşe", true)).resolves.toMatchObject({ uid: "u1" });
    expect(m.ops).toHaveLength(1);
  });
});
