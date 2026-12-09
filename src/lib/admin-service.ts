import { addDoc, getCountFromServer, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import type { QrRecord, QrStatus } from "@/types";
import { col, ref } from "./firestore";
import { generateActivationCode, generateQrToken, hashCode } from "./token";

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
