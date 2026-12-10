import { addDoc, getCountFromServer, getDoc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import type { PublicQr, QrRecord, QrStatus } from "@/types";
import { col, ref } from "./firestore";
import { getPublicQr } from "./qr-service";
import { generateActivationCode, generateQrToken, hashCode } from "./token";
import { validateUsername, validateWhatsappLink } from "./validation";

export interface GeneratedItem { token: string; code: string }

/** Create unclaimed QR records + one-time activation codes. Plain codes are returned ONCE and never stored. */
export async function generateBatch(count: number, adminUid: string): Promise<{ batchId: string; items: GeneratedItem[] }> {
  if (![1, 10, 50, 100].includes(count)) throw new Error("Unsupported batch size.");
  const batchId = `b_${Date.now().toString(36)}`;
  const batch = writeBatch(ref.qr("x").firestore);
  const items: GeneratedItem[] = [];
  for (let i = 0; i < count; i++) {
    const token = generateQrToken();
    const code = generateActivationCode();
    const hash = await hashCode(code);
    items.push({ token, code });
    batch.set(ref.qr(token), { token, ownerId: null, status: "unclaimed", activationHash: hash, batchId, pendingTransferHash: null, createdAt: serverTimestamp(), activatedAt: null, updatedAt: serverTimestamp() });
    batch.set(ref.publicQr(token), { status: "unclaimed", whatsappUsername: null, whatsappLink: null, displayName: null, vehicleNickname: null, description: null, updatedAt: serverTimestamp() });
    batch.set(ref.code(hash), { kind: "activation", qrToken: token, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: adminUid });
  }
  await batch.commit();
  void addDoc(col.auditLogs(), { action: "batch_generated", qrToken: batchId, actorId: adminUid, createdAt: serverTimestamp() }).catch(() => undefined);
  return { batchId, items };
}

export async function listQrs(max = 300): Promise<QrRecord[]> {
  const snap = await getDocs(query(col.qrCodes(), orderBy("createdAt", "desc"), limit(max)));
  return snap.docs.map((d) => ({ ...(d.data() as QrRecord), token: d.id }));
}

export async function getStats() {
  const c = async (q: ReturnType<typeof query>) => (await getCountFromServer(q)).data().count;
  const byStatus = (s: QrStatus) => c(query(col.qrCodes(), where("status", "==", s)));
  const [total, active, unclaimed, inactive, suspended, owners] = await Promise.all([
    c(query(col.qrCodes())), byStatus("active"), byStatus("unclaimed"), byStatus("inactive"), byStatus("suspended"), c(query(col.users())),
  ]);
  return { total, active, unclaimed, inactive, suspended, owners };
}

/** Admin status change: active <-> inactive <-> suspended. Both documents move together. */
export async function adminSetStatus(token: string, status: QrStatus, adminUid: string) {
  const batch = writeBatch(ref.qr(token).firestore);
  batch.update(ref.qr(token), { status, updatedAt: serverTimestamp() });
  batch.update(ref.publicQr(token), { status, updatedAt: serverTimestamp() });
  await batch.commit();
  void addDoc(col.auditLogs(), { action: `status_${status}`, qrToken: token, actorId: adminUid, createdAt: serverTimestamp() }).catch(() => undefined);
}

/**
 * Revoke an unused activation code. The code record is kept and flagged `revoked`, so a later attempt to use it is
 * refused with an explicit "revoked" message. With `reissue`, a fresh replacement code is created and returned once.
 */
export async function revokeActivationCode(token: string, oldHash: string | null, adminUid: string, reissue: boolean): Promise<string | null> {
  const batch = writeBatch(ref.qr(token).firestore);
  if (oldHash) batch.set(ref.code(oldHash), { revoked: true, revokedAt: serverTimestamp() }, { merge: true });
  let code: string | null = null;
  let newHash: string | null = oldHash;
  if (reissue) {
    code = generateActivationCode();
    newHash = await hashCode(code);
    batch.set(ref.code(newHash), { kind: "activation", qrToken: token, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: adminUid });
  }
  batch.update(ref.qr(token), { activationHash: newHash, codeRevoked: !reissue, updatedAt: serverTimestamp() });
  await batch.commit();
  void addDoc(col.auditLogs(), { action: reissue ? "code_reissued" : "code_revoked", qrToken: token, actorId: adminUid, createdAt: serverTimestamp() }).catch(() => undefined);
  return code;
}

const chunk = <T,>(a: T[], n: number): T[][] => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, (i + 1) * n));
const audit = (action: string, qrToken: string, adminUid: string) =>
  void addDoc(col.auditLogs(), { action, qrToken, actorId: adminUid, createdAt: serverTimestamp() }).catch(() => undefined);

/**
 * Give unclaimed QRs a NEW activation code (the old one is revoked), returning the plain codes once. This is how a card
 * with a printable tear-off strip is produced for QRs that already exist, because codes are stored only as hashes.
 * Only unclaimed QRs are touched; anything else is ignored.
 */
export async function reissueActivationCodes(records: QrRecord[], adminUid: string): Promise<GeneratedItem[]> {
  const out: GeneratedItem[] = [];
  for (const part of chunk(records.filter((r) => r.status === "unclaimed"), 150)) {
    const batch = writeBatch(ref.qr("x").firestore);
    for (const r of part) {
      const code = generateActivationCode();
      const hash = await hashCode(code);
      if (r.activationHash) batch.set(ref.code(r.activationHash), { revoked: true, revokedAt: serverTimestamp() }, { merge: true });
      batch.set(ref.code(hash), { kind: "activation", qrToken: r.token, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: adminUid });
      batch.update(ref.qr(r.token), { activationHash: hash, codeRevoked: false, updatedAt: serverTimestamp() });
      out.push({ token: r.token, code });
    }
    await batch.commit();
  }
  if (out.length) audit("codes_reissued", `bulk-${out.length}`, adminUid);
  return out;
}

/**
 * Detach the linked user and make the QR blank again: owner, WhatsApp username/link and profile are erased, any pending
 * transfer is cancelled, and a fresh activation code is created (returned once) so the QR can be activated again.
 */
export async function adminResetToUnclaimed(r: QrRecord, adminUid: string): Promise<string> {
  const code = generateActivationCode();
  const hash = await hashCode(code);
  const batch = writeBatch(ref.qr(r.token).firestore);
  for (const h of [r.activationHash, r.pendingTransferHash]) if (h) batch.set(ref.code(h), { revoked: true, revokedAt: serverTimestamp() }, { merge: true });
  batch.set(ref.code(hash), { kind: "activation", qrToken: r.token, used: false, revoked: false, createdAt: serverTimestamp(), expiresAt: null, createdBy: adminUid });
  batch.update(ref.qr(r.token), { ownerId: null, status: "unclaimed", activatedAt: null, pendingTransferHash: null, claimedWithHash: null, activationHash: hash, codeRevoked: false, updatedAt: serverTimestamp() });
  batch.set(ref.publicQr(r.token), { status: "unclaimed", whatsappUsername: null, whatsappLink: null, displayName: null, vehicleNickname: null, description: null, updatedAt: serverTimestamp() });
  await batch.commit();
  audit("qr_reset_unclaimed", r.token, adminUid);
  return code;
}

/** Admin edit of the WhatsApp details of an owned QR. Same validation as owners get. */
export async function adminUpdateProfile(token: string, input: { username: string; link: string }) {
  const u = validateUsername(input.username);
  if (!u.ok) throw new Error(u.error);
  const l = validateWhatsappLink(input.link);
  if (!l.ok) throw new Error(l.error);
  const batch = writeBatch(ref.qr(token).firestore);
  batch.update(ref.publicQr(token), { whatsappUsername: u.value, whatsappLink: l.value, updatedAt: serverTimestamp() });
  batch.update(ref.qr(token), { updatedAt: serverTimestamp() });
  await batch.commit();
}

export interface QrDetails { profile: PublicQr | null; owner: { uid: string; email: string; displayName: string } | null; note: string }

/** Everything the detail dialog shows. The note lives in an admin-only collection so owners can never read it. */
export async function getQrDetails(r: QrRecord): Promise<QrDetails> {
  const [profile, ownerSnap, noteSnap] = await Promise.all([
    getPublicQr(r.token),
    r.ownerId ? getDoc(ref.user(r.ownerId)).catch(() => null) : Promise.resolve(null),
    getDoc(ref.note(r.token)).catch(() => null),
  ]);
  const o = ownerSnap?.exists() ? (ownerSnap.data() as { email?: string; displayName?: string }) : null;
  return {
    profile,
    owner: r.ownerId ? { uid: r.ownerId, email: o?.email ?? "", displayName: o?.displayName ?? "" } : null,
    note: noteSnap?.exists() ? String((noteSnap.data() as { note?: string }).note ?? "") : "",
  };
}

export async function saveAdminNote(token: string, note: string, adminUid: string) {
  const batch = writeBatch(ref.qr(token).firestore);
  batch.set(ref.note(token), { note: note.slice(0, 1000), updatedAt: serverTimestamp(), updatedBy: adminUid });
  await batch.commit();
}

type Deletable = Pick<QrRecord, "token" | "activationHash" | "pendingTransferHash" | "claimedWithHash">;

/**
 * Permanently delete QRs together with everything attached to them: public profile, admin note and EVERY activation /
 * transfer code that points at them. Printed stickers of deleted QRs show "QR code not found". Works in safe batch sizes.
 */
export async function deleteQrs(records: Deletable[], adminUid: string, onProgress?: (done: number) => void): Promise<number> {
  let done = 0;
  for (const part of chunk(records, 30)) {
    const tokens = part.map((r) => r.token);
    const codes = await getDocs(query(col.activationCodes(), where("qrToken", "in", tokens)));
    const codeIds = new Set<string>(codes.docs.map((d) => d.id));
    for (const r of part) for (const h of [r.activationHash, r.pendingTransferHash, r.claimedWithHash]) if (h) codeIds.add(h);
    const batch = writeBatch(ref.qr("x").firestore);
    codeIds.forEach((id) => batch.delete(ref.code(id)));
    for (const r of part) { batch.delete(ref.qr(r.token)); batch.delete(ref.publicQr(r.token)); batch.delete(ref.note(r.token)); }
    await batch.commit();
    done += part.length;
    onProgress?.(done);
  }
  if (done) audit("qr_deleted_bulk", `bulk-${done}`, adminUid);
  return done;
}

/** Delete EVERY QR (all pages, not just the ones on screen), then sweep leftover code records. */
export async function deleteAllQrs(adminUid: string, onProgress?: (done: number) => void): Promise<number> {
  let total = 0;
  for (let guard = 0; guard < 2000; guard++) {
    const snap = await getDocs(query(col.qrCodes(), limit(150)));
    if (snap.docs.length === 0) break;
    const records = snap.docs.map((d) => ({ ...(d.data() as QrRecord), token: d.id }));
    total += await deleteQrs(records, adminUid);
    onProgress?.(total);
  }
  for (let guard = 0; guard < 2000; guard++) {
    const left = await getDocs(query(col.activationCodes(), limit(400)));
    if (left.docs.length === 0) break;
    const batch = writeBatch(ref.qr("x").firestore);
    left.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  for (let guard = 0; guard < 2000; guard++) {
    const notes = await getDocs(query(col.adminNotes(), limit(400)));
    if (notes.docs.length === 0) break;
    const batch = writeBatch(ref.qr("x").firestore);
    notes.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return total;
}

export const countAllQrs = async () => (await getCountFromServer(query(col.qrCodes()))).data().count;
