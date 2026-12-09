"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { getOwnedQrs } from "@/lib/qr-service";
import { friendlyError } from "@/lib/firestore";
import type { OwnedQr } from "@/types";

interface Ctx { qrs: OwnedQr[]; selected: OwnedQr | null; select: (token: string) => void; reload: () => Promise<void>; loading: boolean; error: string | null }
const C = createContext<Ctx>({ qrs: [], selected: null, select: () => undefined, reload: async () => undefined, loading: true, error: null });

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [qrs, setQrs] = useState<OwnedQr[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!user) return;
    try { setQrs(await getOwnedQrs(user.uid)); setError(null); } catch (e) { setError(friendlyError(e)); } finally { setLoading(false); }
  }, [user]);
  useEffect(() => { void reload(); }, [reload]);

  const selected = qrs.find((q) => q.token === token) ?? qrs[0] ?? null;
  return <C.Provider value={{ qrs, selected, select: setToken, reload, loading, error }}>{children}</C.Provider>;
}
export const useDashboard = () => useContext(C);
