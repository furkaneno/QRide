import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  updateProfile,
} from "firebase/auth";
import { serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseAuth } from "./firebase";
import { ref } from "./firestore";

export async function signUp(email: string, password: string, displayName: string) {
  const cred = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
  await updateProfile(cred.user, { displayName });
  await setDoc(ref.user(cred.user.uid), { uid: cred.user.uid, displayName, email, createdAt: serverTimestamp() });
  return cred.user;
}

export const signIn = (email: string, password: string) => signInWithEmailAndPassword(getFirebaseAuth(), email, password);
export const signOut = () => fbSignOut(getFirebaseAuth());
export const resetPassword = (email: string) => sendPasswordResetEmail(getFirebaseAuth(), email);
