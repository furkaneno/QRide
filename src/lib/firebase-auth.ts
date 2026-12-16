import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from "firebase/auth";
import { serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { getFirebaseAuth } from "./firebase";
import { ref } from "./firestore";

/**
 * Creates the account. When `acceptedPolicies` is true (the visitor ticked the Aydınlatma Metni / Gizlilik Politikası box),
 * the moment is stored as `acceptedPoliciesAt` on users/{uid}. That second write is separate and best effort: if the rules
 * on the server do not know the field yet, the account is still created normally.
 */
export async function signUp(email: string, password: string, displayName: string, acceptedPolicies = false) {
  const cred = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  await updateProfile(cred.user, { displayName });
  await setDoc(ref.user(cred.user.uid), { uid: cred.user.uid, displayName, email, createdAt: serverTimestamp() });
  if (acceptedPolicies) {
    try { await updateDoc(ref.user(cred.user.uid), { acceptedPoliciesAt: serverTimestamp() }); } catch (e) { console.warn("acceptedPoliciesAt not stored", e); }
  }
  return cred.user;
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(getFirebaseAuth(), email, password);
export const signOut = () => fbSignOut(getFirebaseAuth());
export const resetPassword = (email: string) => sendPasswordResetEmail(getFirebaseAuth(), email);
