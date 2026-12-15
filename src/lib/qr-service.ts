import { getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import type { OwnedQr, PublicQr, QrRecord, QrStatus } from "@/types";
import { col, ref } from "./firestore";
import { validateUsername, type ProfileInput } from "./validation";

export async function getPublicQr(token: string): Promise<PublicQr | null> {
  const snap = await getDoc(ref.publicQr(token));
  if (!snap.exists()) return null;
  const d = snap.data();
  return {
    token,
    status: d.status,
    whatsappUsername: d.whatsappUsername ?? null,
    whatsappLink: d.whatsappLink ?? null,
    displayName: d.displayName ?? null,
    vehicleNickname: d.vehicleNickname ?? null,
    description: d.description ?? null,
  };
}

/**
 * True when the signed-in user is the owner of this QR. Used after a reload so that someone who has just activated their
 * QR sees "ready" instead of "already active". Anyone else is refused by the rules (permission-denied), which means false.
 */
export async function isOwnedBy(token: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(ref.qr(token));
    return snap.exists() && snap.data()?.ownerId === uid;
  } catch { return false; }
}

export async function getOwnedQrs(uid: string): Promise<OwnedQr[]> {
  const snap = await getDocs(query(col.qrCodes(), where("ownerId", "==", uid)));
  const rows = await Promise.all(
    snap.docs.map(async (d) => {
      const rec = { token: d.id, ...(d.data() as Omit<QrRecord, "token">) } as QrRecord;
      return { ...rec, profile: await getPublicQr(d.id) } as OwnedQr;
    }),
  );
  return rows.sort((a, b) => (a.activatedAt?.seconds ?? 0) - (b.activatedAt?.seconds ?? 0));
}

/** Owner can switch between active/inactive. Writes both documents atomically. */
export async function setOwnerStatus(token: string, status: Extract<QrStatus, "active" | "inactive">) {
  const batch = writeBatch(ref.qr(token).firestore);
  batch.update(ref.qr(token), { status, updatedAt: serverTimestamp() });
  batch.update(ref.publicQr(token), { status, updatedAt: serverTimestamp() });
  await batch.commit();
}

/** Change username / link / optional profile. The QR token and URL never change. */
export async function updateProfileFields(token: string, input: ProfileInput) {
  const u = validateUsername(input.username);
  if (!u.ok) throw new Error(u.error);
  await updateDoc(ref.publicQr(token), {
    whatsappUsername: u.value,
    displayName: input.displayName?.trim() || null,
    vehicleNickname: input.vehicleNickname?.trim() || null,
    description: input.description?.trim() || null,
    updatedAt: serverTimestamp(),
  });
}

export async function ensureUserDoc(uid: string, displayName: string | null, email: string | null) {
  const snap = await getDoc(ref.user(uid));
  if (!snap.exists()) await setDoc(ref.user(uid), { uid, displayName: displayName ?? "", email: email ?? "", createdAt: serverTimestamp() });
}
