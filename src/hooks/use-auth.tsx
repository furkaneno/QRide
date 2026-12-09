"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { getDoc } from "firebase/firestore";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";
import { ref } from "@/lib/firestore";

interface AuthState { user: User | null; isAdmin: boolean; loading: boolean }
const Ctx = createContext<AuthState>({ user: null, isAdmin: false, loading: true });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Anonymous visitors on the public QR page never need Firebase Auth: don't start it there at all.
  const needsAuth = isFirebaseConfigured && !pathname.startsWith("/q/");
  const [state, setState] = useState<AuthState>({ user: null, isAdmin: false, loading: needsAuth });
  useEffect(() => {
    if (!needsAuth) { setState((s) => (s.loading ? { user: null, isAdmin: false, loading: false } : s)); return; }
    setState((s) => (s.user || s.loading ? s : { ...s, loading: true })); // re-entering an auth page after /q/*
    return onAuthStateChanged(getFirebaseAuth(), async (user) => {
      let isAdmin = false;
      if (user) {
        try { isAdmin = (await getDoc(ref.admin(user.uid))).exists(); } catch { isAdmin = false; }
      }
      setState({ user, isAdmin, loading: false });
    });
  }, [needsAuth]);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}
export const useAuth = () => useContext(Ctx);
