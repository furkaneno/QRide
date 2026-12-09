"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Lang } from "@/config/site";

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: "en", setLang: () => undefined });

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("qride-lang") as Lang | null;
      const initial: Lang = saved === "tr" || saved === "en" ? saved : navigator.language?.toLowerCase().startsWith("tr") ? "tr" : "en";
      setLangState(initial);
      document.documentElement.lang = initial;
    } catch { /* storage unavailable */ }
  }, []);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    document.documentElement.lang = l;
    try { localStorage.setItem("qride-lang", l); } catch { /* ignore */ }
  }, []);
  return <Ctx.Provider value={{ lang, setLang }}>{children}</Ctx.Provider>;
}
export const useLang = () => useContext(Ctx);
