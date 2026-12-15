"use client";
import { useEffect } from "react";
import { useLang } from "@/hooks/use-lang";

const T = {
  en: { title: "Something went wrong", body: "The page hit an unexpected problem. Your data is safe. Reload to continue.", reload: "Reload page" },
  tr: { title: "Bir sorun oluştu", body: "Sayfada beklenmeyen bir sorun çıktı. Verileriniz güvende. Devam etmek için sayfayı yenileyin.", reload: "Sayfayı yenile" },
} as const;

/** Route-level safety net: a failing component shows this card with a reload button instead of a blank white screen. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { lang } = useLang();
  const t = T[lang];
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-xl font-semibold text-forest">{t.title}</h1>
      <p className="text-sm text-muted">{t.body}</p>
      <button type="button" onClick={() => { reset(); window.location.reload(); }} className="inline-flex h-12 items-center justify-center rounded-xl bg-emerald px-6 text-base font-medium text-white hover:bg-emerald-dark">
        <span>{t.reload}</span>
      </button>
    </main>
  );
}
