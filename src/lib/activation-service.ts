import { addDoc, getDoc, serverTimestamp, Timestamp, writeBatch } from "firebase/firestore";
import { TRANSFER_VALIDITY_DAYS } from "@/config/site";
import { col, ref } from "./firestore";
import { generateActivationCode, hashCode, isValidCodeShape } from "./token";
import { validateUsername, validateWhatsappLink, type ProfileInput } from "./validation";

export class ActivationError extends Error {
  constructor(message: string, readonly kind: "denied" | "code" | "input" | "invalid" | "revoked" | "used" | "wrong_qr" | "expired" = "input") { super(message); }
}

const CLAIM_DENIED = "This code is invalid, already used, revoked, expired, or belongs to a different QR.";

/**
 * Claim a QR with a one-time activation code (unclaimed QR) or a transfer code (active QR changing owner).
 * Everything happens in one atomic batch; Firestore Security Rules verify the code server-side
 * (code exists, matches this QR, unused, unexpired) so the browser cannot cheat.
 */
export async function claimQr(args: { token: string; code: string; uid: string; profile: ProfileInput }) {
  const { token, code, uid, profile } = args;
  if (!isValidCodeShape(code)) throw new ActivationError("Enter the 16-character activation code.", "code");
  const u = validateUsername(profile.username);
  if (!u.ok) throw new ActivationError(u.error);
  const l = validateWhatsappLink(profile.link ?? "");
  if (!l.ok) throw new ActivationError(l.error);

  const hash = await hashCode(code);

  // Explain refusals clearly. Rules re-check everything atomically below; this read only improves the message.
  let info: Record<string, unknown> | "missing" | null = null;
  try {
    const snap = await getDoc(ref.code(hash));
    info = snap.exists() ? (snap.data() as Record<string, unknown>) : "missing";
  } catch (err) {
    if ((err as { code?: string }).code !== "permission-denied") throw err;
  }
  if (info === "missing" || (info && info.qrToken === undefined)) throw new ActivationError("This activation code is not valid.", "invalid");
  if (info) {
    if (info.revoked === true) throw new ActivationError("This activation code has been revoked.", "revoked");
    if (info.used === true) throw new ActivationError("This activation code has already been used.", "used");
    if (info.qrToken !== token) throw new ActivationError("This code belongs to a different QR.", "wrong_qr");
    const exp = info.expiresAt as { toMillis?: () => number } | null | undefined;
    if (exp?.toMillis && exp.toMillis() < Date.now()) throw new ActivationError("This code has expired.", "expired");
  }

  const batch = writeBatch(ref.qr(token).firestore);
  batch.update(ref.qr(token), {
    ownerId: uid,
    status: "active",
    activatedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    claimedWithHash: hash,
    pendingTransferHash: null,
  });
  // Full overwrite wipes the previous owner's username, link and profile on transfer.
  batch.set(ref.publicQr(token), {
    status: "active",
    whatsappUsername: u.value,
    whatsappLink: l.value,
    displayName: profile.displayName?.trim() || null,
    vehicleNickname: profile.vehicleNickname?.trim() || null,
    description: profile.description?.trim() || null,
    updatedAt: serverTimestamp(),
  });
  batch.update(ref.code(hash), { used: true, usedAt: serverTimestamp() });
  try {
    await batch.commit();
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "permission-denied" || code === "not-found") throw new ActivationError(CLAIM_DENIED, "denied");
    throw err;
  }
  void addDoc(col.auditLogs(), { action: "qr_claimed", qrToken: token, actorId: uid, createdAt: serverTimestamp() }).catch(() => undefined);
}

/** Current owner starts a transfer. Returns the one-time code; it is shown once and only its hash is stored. */
export async function startTransfer(token: string, uid: string, previousHash?: string | null) {
  const code = generateActivationCode();
  const hash = await hashCode(code);
  const expires = new Date(Date.now() + TRANSFER_VALIDITY_DAYS * 24 * 3600 * 1000 - 60_000);
  const batch = writeBatch(ref.qr(token).firestore);
  // A second transfer replaces the first; the old code must not stay claimable.
  if (previousHash) batch.delete(ref.code(previousHash));
  batch.set(ref.code(hash), {
    kind: "transfer",
    qrToken: token,
    fromOwner: uid,
    used: false,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(expires),
  });
  batch.update(ref.qr(token), { pendingTransferHash: hash, updatedAt: serverTimestamp() });
  await batch.commit();
  void addDoc(col.auditLogs(), { action: "transfer_started", qrToken: token, actorId: uid, createdAt: serverTimestamp() }).catch(() => undefined);
  return { code, expires };
}

export async function cancelTransfer(token: string, pendingHash: string, uid: string) {
  const batch = writeBatch(ref.qr(token).firestore);
  batch.delete(ref.code(pendingHash));
  batch.update(ref.qr(token), { pendingTransferHash: null, updatedAt: serverTimestamp() });
  await batch.commit();
  void addDoc(col.auditLogs(), { action: "transfer_cancelled", qrToken: token, actorId: uid, createdAt: serverTimestamp() }).catch(() => undefined);
}
