import { collection, doc } from "firebase/firestore";
import { getDb } from "./firebase";

export const col = {
  qrCodes: () => collection(getDb(), "qrCodes"),
  publicQr: () => collection(getDb(), "publicQr"),
  users: () => collection(getDb(), "users"),
  auditLogs: () => collection(getDb(), "auditLogs"),
  activationCodes: () => collection(getDb(), "activationCodes"),
  adminNotes: () => collection(getDb(), "adminNotes"),
  adminCodes: () => collection(getDb(), "adminCodes"),
};

export const ref = {
  qr: (token: string) => doc(getDb(), "qrCodes", token),
  publicQr: (token: string) => doc(getDb(), "publicQr", token),
  user: (uid: string) => doc(getDb(), "users", uid),
  admin: (uid: string) => doc(getDb(), "admins", uid),
  code: (hash: string) => doc(getDb(), "activationCodes", hash),
  note: (token: string) => doc(getDb(), "adminNotes", token),
  adminCode: (token: string) => doc(getDb(), "adminCodes", token),
};

/** Convert any Firebase/network error into a safe message. Raw errors are never shown to users. */
export function friendlyError(err: unknown, fallback = "Something went wrong. Please try again."): string {
  const code = (err as { code?: string })?.code ?? "";
  if (code === "permission-denied") return "You don't have permission to do that.";
  if (code === "unavailable" || code === "deadline-exceeded" || code === "auth/network-request-failed") return "Connection problem. Check your internet and try again.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") return "Email or password is incorrect.";
  if (code === "auth/email-already-in-use") return "An account with this email already exists.";
  if (code === "auth/too-many-requests") return "Too many attempts. Please wait a moment and try again.";
  if (code === "auth/weak-password") return "Choose a stronger password.";
  return fallback;
}
