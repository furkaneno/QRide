/**
 * Firestore Security Rules tests.
 * NOT EXECUTED in the environment where this project was generated (the emulator could not be downloaded there).
 * Run them yourself:  npm run test:rules   (needs Java 21+ and firebase-tools; downloads the Firestore emulator)
 * They are skipped automatically when no emulator is running.
 */
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { type Firestore, deleteDoc, doc, getDoc, getDocs, collection, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch } from "firebase/firestore";
import { generateActivationCode, hashCode } from "@/lib/token";

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const TOKEN = "A8X92KB7Y3MN";
const TOKEN2 = "B7Y3MNA8X92K";
let env: RulesTestEnvironment;
// rules-unit-testing v4 types its contexts with the compat Firestore; the modular functions accept it at runtime.
const F = (c: { firestore(): unknown }) => c.firestore() as unknown as Firestore;

const publicProfile = (username: string, status = "active") => ({ status, whatsappUsername: username, whatsappLink: null, displayName: null, vehicleNickname: null, description: null, updatedAt: serverTimestamp() });

async function seed(code: string, token = TOKEN) {
  const hash = await hashCode(code);
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = F(ctx);
    await setDoc(doc(db, "admins/admin1"), { createdAt: new Date() });
    await setDoc(doc(db, `qrCodes/${token}`), { token, ownerId: null, status: "unclaimed", activationHash: hash, batchId: "b", pendingTransferHash: null, createdAt: new Date(), activatedAt: null, updatedAt: new Date() });
    await setDoc(doc(db, `publicQr/${token}`), { status: "unclaimed", whatsappUsername: null, whatsappLink: null, displayName: null, vehicleNickname: null, description: null, updatedAt: new Date() });
    await setDoc(doc(db, `activationCodes/${hash}`), { kind: "activation", qrToken: token, used: false, createdAt: new Date(), expiresAt: null, createdBy: "admin1" });
  });
  return hash;
}

async function claim(uid: string, code: string, username: string, token = TOKEN) {
  const db = F(env.authenticatedContext(uid));
  const hash = await hashCode(code);
  const b = writeBatch(db);
  b.update(doc(db, `qrCodes/${token}`), { ownerId: uid, status: "active", activatedAt: serverTimestamp(), updatedAt: serverTimestamp(), claimedWithHash: hash, pendingTransferHash: null });
  b.set(doc(db, `publicQr/${token}`), publicProfile(username));
  b.update(doc(db, `activationCodes/${hash}`), { used: true, usedAt: serverTimestamp() });
  return b.commit();
}

describe.skipIf(!emulator)("firestore.rules", () => {
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: "demo-qride", firestore: { rules: readFileSync("firestore.rules", "utf8") } });
  });
  afterAll(async () => { await env?.cleanup(); });
  beforeEach(async () => { await env.clearFirestore(); });

  it("users/{uid}: acceptedPoliciesAt can be set once at consent time (server time) by the owner, never rewritten, never by someone else", async () => {
    const u1 = F(env.authenticatedContext("u1")), u2 = F(env.authenticatedContext("u2"));
    await assertSucceeds(setDoc(doc(u1, "users/u1"), { uid: "u1", displayName: "A", email: "a@b.co", createdAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(u2, "users/u1"), { acceptedPoliciesAt: serverTimestamp() }));          // somebody else
    await assertFails(updateDoc(doc(u1, "users/u1"), { acceptedPoliciesAt: Timestamp.fromDate(new Date(2020, 0, 1)) })); // forged time
    await assertFails(updateDoc(doc(u1, "users/u1"), { acceptedPoliciesAt: serverTimestamp(), email: "x@y.co" })); // other fields
    await assertSucceeds(updateDoc(doc(u1, "users/u1"), { acceptedPoliciesAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(u1, "users/u1"), { acceptedPoliciesAt: serverTimestamp() }));          // no second write
    await assertSucceeds(updateDoc(doc(u1, "users/u1"), { displayName: "B" }));                            // normal edits still fine
  });
  it("anonymous visitors can get a publicQr doc but cannot list, nor read private collections", async () => {
    const code = generateActivationCode(); const hash = await seed(code);
    const db = F(env.unauthenticatedContext());
    await assertSucceeds(getDoc(doc(db, `publicQr/${TOKEN}`)));
    await assertFails(getDocs(collection(db, "publicQr")));
    await assertFails(getDoc(doc(db, `qrCodes/${TOKEN}`)));
    await assertFails(getDoc(doc(db, `activationCodes/${hash}`)));
    await assertFails(setDoc(doc(db, `publicQr/${TOKEN}`), publicProfile("hacker")));
    void hash;
  });

  it("a signed-in user can GET a code they already know (to explain refusals) but cannot LIST codes or qrCodes", async () => {
    const code = generateActivationCode(); const hash = await seed(code);
    const db = F(env.authenticatedContext("u1"));
    await assertSucceeds(getDoc(doc(db, `activationCodes/${hash}`)));
    await assertFails(getDocs(collection(db, "activationCodes")));
    await assertFails(getDocs(collection(db, "qrCodes")));
    await assertFails(getDoc(doc(F(env.unauthenticatedContext()), `activationCodes/${hash}`)));
  });

  it("only an admin (document in /admins) can create inventory", async () => {
    await seed(generateActivationCode());
    const qr = { token: TOKEN2, ownerId: null, status: "unclaimed", activationHash: "h", batchId: "b", pendingTransferHash: null, createdAt: serverTimestamp(), activatedAt: null, updatedAt: serverTimestamp() };
    await assertFails(setDoc(doc(F(env.authenticatedContext("u1")), `qrCodes/${TOKEN2}`), qr));
    await assertSucceeds(setDoc(doc(F(env.authenticatedContext("admin1")), `qrCodes/${TOKEN2}`), qr));
  });

  it("clients can never write /admins", async () => {
    await assertFails(setDoc(doc(F(env.authenticatedContext("u1")), "admins/u1"), { createdAt: serverTimestamp() }));
  });

  it("claim with the right code succeeds once; replaying the same code fails", async () => {
    const code = generateActivationCode(); await seed(code);
    await assertSucceeds(claim("u1", code, "furkan34"));
    await assertFails(claim("u2", code, "thief"));
  });

  it("wrong code, or a code belonging to another QR, cannot claim", async () => {
    const code = generateActivationCode(); await seed(code);
    const other = generateActivationCode(); await seed(other, TOKEN2);
    await assertFails(claim("u1", generateActivationCode(), "x1y2z3"));
    await assertFails(claim("u1", other, "furkan34")); // other's code against TOKEN
  });

  it("a claim cannot write an invalid username", async () => {
    const code = generateActivationCode(); await seed(code);
    await assertFails(claim("u1", code, "1bad"));
  });

  it("owner can deactivate/reactivate; a stranger cannot", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    const owner = F(env.authenticatedContext("owner"));
    const toggle = (d: Firestore, status: string) => {
      const b = writeBatch(d);
      b.update(doc(d, `qrCodes/${TOKEN}`), { status, updatedAt: serverTimestamp() });
      b.update(doc(d, `publicQr/${TOKEN}`), { status, updatedAt: serverTimestamp() });
      return b.commit();
    };
    await assertSucceeds(toggle(owner, "inactive"));
    await assertSucceeds(toggle(owner, "active"));
    await assertFails(toggle(F(env.authenticatedContext("stranger")), "inactive"));
  });

  it("owner cannot change ownerId, and cannot un-suspend", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    const owner = F(env.authenticatedContext("owner"));
    await assertFails(updateDoc(doc(owner, `qrCodes/${TOKEN}`), { ownerId: "someone", updatedAt: serverTimestamp() }));
    const admin = F(env.authenticatedContext("admin1")); const b = writeBatch(admin);
    b.update(doc(admin, `qrCodes/${TOKEN}`), { status: "suspended" }); b.update(doc(admin, `publicQr/${TOKEN}`), { status: "suspended" }); await b.commit();
    await assertFails(updateDoc(doc(owner, `qrCodes/${TOKEN}`), { status: "active", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(owner, `publicQr/${TOKEN}`), { ...publicProfile("furkan35", "suspended") }));
  });

  it("owner can change username without touching the token", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    await assertSucceeds(updateDoc(doc(F(env.authenticatedContext("owner")), `publicQr/${TOKEN}`), { whatsappUsername: "furkan35", updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(F(env.authenticatedContext("stranger")), `publicQr/${TOKEN}`), { whatsappUsername: "evil", updatedAt: serverTimestamp() }));
  });

  it("transfer: owner issues a code, new owner claims it, old owner loses control and old profile is replaced", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    const tcode = generateActivationCode(); const thash = await hashCode(tcode);
    const odb = F(env.authenticatedContext("owner")); const tb = writeBatch(odb);
    tb.set(doc(odb, `activationCodes/${thash}`), { kind: "transfer", qrToken: TOKEN, fromOwner: "owner", used: false, createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 6 * 86400000) });
    tb.update(doc(odb, `qrCodes/${TOKEN}`), { pendingTransferHash: thash, updatedAt: serverTimestamp() });
    await assertSucceeds(tb.commit());
    await assertFails(claim("owner", tcode, "furkan34")); // cannot claim own QR
    await assertSucceeds(claim("buyer", tcode, "newowner"));
    let pubUsername: unknown;
    await env.withSecurityRulesDisabled(async (ctx) => { pubUsername = (await getDoc(doc(F(ctx), `publicQr/${TOKEN}`))).data()?.whatsappUsername; });
    expect(pubUsername).toBe("newowner");
    await assertFails(updateDoc(doc(odb, `publicQr/${TOKEN}`), { whatsappUsername: "furkan34", updatedAt: serverTimestamp() }));
  });

  it("a stranger cannot create a transfer code for a QR they do not own; owner can cancel their own", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    const h = await hashCode(generateActivationCode());
    const sdb = F(env.authenticatedContext("stranger"));
    await assertFails(setDoc(doc(sdb, `activationCodes/${h}`), { kind: "transfer", qrToken: TOKEN, fromOwner: "stranger", used: false, createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 86400000) }));
    const odb = F(env.authenticatedContext("owner"));
    await assertSucceeds(setDoc(doc(odb, `activationCodes/${h}`), { kind: "transfer", qrToken: TOKEN, fromOwner: "owner", used: false, createdAt: serverTimestamp(), expiresAt: Timestamp.fromMillis(Date.now() + 86400000) }));
    await assertSucceeds(deleteDoc(doc(odb, `activationCodes/${h}`)));
  });

  it("audit logs: anyone signed in can append their own, only admins can read, nobody can edit", async () => {
    await seed(generateActivationCode());
    const udb = F(env.authenticatedContext("u1"));
    const ref = doc(collection(udb, "auditLogs"));
    await assertSucceeds(setDoc(ref, { action: "qr_claimed", qrToken: TOKEN, actorId: "u1", createdAt: serverTimestamp() }));
    await assertFails(getDoc(ref));
    await assertFails(updateDoc(ref, { action: "x" }));
    await assertFails(setDoc(doc(collection(udb, "auditLogs")), { action: "qr_claimed", qrToken: TOKEN, actorId: "someone-else", createdAt: serverTimestamp() }));
  });
});

// Revoked activation codes must be refused (NOT EXECUTED here, see header).
describe.skipIf(!emulator)("firestore.rules: revoke", () => {
  it("only admins can revoke; a revoked code can no longer claim; legacy code docs without a `revoked` field still work", async () => {
    const code = generateActivationCode(); const hash = await seed(code);
    await assertFails(setDoc(doc(F(env.authenticatedContext("u1")), `activationCodes/${hash}`), { revoked: true }, { merge: true }));
    await assertSucceeds(setDoc(doc(F(env.authenticatedContext("admin1")), `activationCodes/${hash}`), { revoked: true, revokedAt: serverTimestamp() }, { merge: true }));
    await assertFails(claim("u1", code, "furkan34"));
    const other = generateActivationCode(); await seed(other, TOKEN2); // seeded without a `revoked` field (legacy shape)
    await assertSucceeds(claim("u2", other, "furkan35", TOKEN2));
  });
});

// Admin delete / notes / reset (NOT EXECUTED here, see header).
describe.skipIf(!emulator)("firestore.rules: admin delete, notes, reset", () => {
  it("adminCodes (readable activation code copy): admin read/write only; owners, other users and visitors get nothing", async () => {
    const code = generateActivationCode(); await seed(code);
    const admin = F(env.authenticatedContext("admin1"));
    const owner = F(env.authenticatedContext("u1"));
    const anon = F(env.unauthenticatedContext());
    await assertSucceeds(setDoc(doc(admin, `adminCodes/${TOKEN}`), { code, hash: "h", updatedAt: serverTimestamp(), updatedBy: "admin1" }));
    await assertSucceeds(getDoc(doc(admin, `adminCodes/${TOKEN}`)));
    await assertFails(getDoc(doc(owner, `adminCodes/${TOKEN}`)));
    await assertFails(getDoc(doc(anon, `adminCodes/${TOKEN}`)));
    await assertFails(getDocs(collection(owner, "adminCodes")));
    await assertFails(setDoc(doc(owner, `adminCodes/${TOKEN}`), { code: "x", hash: "h" }));
    await assertFails(setDoc(doc(anon, `adminCodes/${TOKEN}`), { code: "x", hash: "h" }));
    await assertFails(deleteDoc(doc(owner, `adminCodes/${TOKEN}`)));
    await assertSucceeds(deleteDoc(doc(admin, `adminCodes/${TOKEN}`)));
  });

  it("only admins can delete a QR (+ profile + codes) or touch adminNotes; owners cannot even read notes", async () => {
    const code = generateActivationCode(); const hash = await seed(code); await claim("owner", code, "furkan34");
    const owner = F(env.authenticatedContext("owner")), admin = F(env.authenticatedContext("admin1")), anon = F(env.unauthenticatedContext());
    await assertFails(setDoc(doc(owner, `adminNotes/${TOKEN}`), { note: "x" }));
    await assertSucceeds(setDoc(doc(admin, `adminNotes/${TOKEN}`), { note: "call back", updatedAt: serverTimestamp(), updatedBy: "admin1" }));
    await assertFails(getDoc(doc(owner, `adminNotes/${TOKEN}`)));
    await assertFails(getDoc(doc(anon, `adminNotes/${TOKEN}`)));
    await assertFails(deleteDoc(doc(owner, `qrCodes/${TOKEN}`)));
    await assertFails(deleteDoc(doc(owner, `publicQr/${TOKEN}`)));
    await assertFails(deleteDoc(doc(anon, `publicQr/${TOKEN}`)));
    const b = writeBatch(admin);
    b.delete(doc(admin, `qrCodes/${TOKEN}`)); b.delete(doc(admin, `publicQr/${TOKEN}`)); b.delete(doc(admin, `adminNotes/${TOKEN}`)); b.delete(doc(admin, `activationCodes/${hash}`));
    await assertSucceeds(b.commit());
    await env.withSecurityRulesDisabled(async (ctx) => { expect((await getDoc(doc(F(ctx), `publicQr/${TOKEN}`))).exists()).toBe(false); });
  });
  it("admin can empty an owned QR (owner removed, new code) and a new user can then claim it; the old owner cannot", async () => {
    const code = generateActivationCode(); await seed(code); await claim("owner", code, "furkan34");
    const admin = F(env.authenticatedContext("admin1"));
    const fresh = generateActivationCode(); const fh = await hashCode(fresh);
    const b = writeBatch(admin);
    b.set(doc(admin, `activationCodes/${fh}`), { kind: "activation", qrToken: TOKEN, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: "admin1" });
    b.update(doc(admin, `qrCodes/${TOKEN}`), { ownerId: null, status: "unclaimed", activatedAt: null, pendingTransferHash: null, claimedWithHash: null, activationHash: fh, codeRevoked: false, updatedAt: serverTimestamp() });
    b.set(doc(admin, `publicQr/${TOKEN}`), { status: "unclaimed", whatsappUsername: null, whatsappLink: null, displayName: null, vehicleNickname: null, description: null, updatedAt: serverTimestamp() });
    await assertSucceeds(b.commit());
    await assertFails(updateDoc(doc(F(env.authenticatedContext("owner")), `publicQr/${TOKEN}`), { whatsappUsername: "furkan34", updatedAt: serverTimestamp() }));
    await assertSucceeds(claim("newbuyer", fresh, "newbuyer1"));
  });
  it("admin can reissue a code: the revoked old code can no longer claim, the new one can", async () => {
    const old = generateActivationCode(); const oh = await seed(old);
    const admin = F(env.authenticatedContext("admin1"));
    const fresh = generateActivationCode(); const fh = await hashCode(fresh);
    const b = writeBatch(admin);
    b.set(doc(admin, `activationCodes/${oh}`), { revoked: true, revokedAt: serverTimestamp() }, { merge: true });
    b.set(doc(admin, `activationCodes/${fh}`), { kind: "activation", qrToken: TOKEN, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: "admin1" });
    b.update(doc(admin, `qrCodes/${TOKEN}`), { activationHash: fh, codeRevoked: false, updatedAt: serverTimestamp() });
    await assertSucceeds(b.commit());
    await assertFails(claim("u1", old, "furkan34"));
    await assertSucceeds(claim("u1", fresh, "furkan34"));
  });
});
