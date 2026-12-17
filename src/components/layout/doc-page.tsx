"use client";
import { useLang } from "@/hooks/use-lang";
import { Logo } from "./logo";
import { LangToggle, SiteFooter } from "./site-chrome";

export type Bilingual = { en: string; tr: string };

/** Shared frame of the plain document pages (terms, contact, report, KVKK, privacy). Has the EN / TR switch. */
export function DocPage({ title, subtitle, children }: { title: string | Bilingual; subtitle?: string; children: React.ReactNode }) {
  const { lang } = useLang();
  return (
    <>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5"><Logo /><LangToggle /></header>
      <main className="mx-auto max-w-3xl space-y-4 px-5 pb-20 pt-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-forest [&_li]:ml-5 [&_li]:list-disc [&_p]:leading-relaxed [&_p]:text-ink/90 [&_a]:text-emerald [&_a]:underline">
        <h1 className="text-3xl font-semibold tracking-tight text-forest">{typeof title === "string" ? title : title[lang]}</h1>
        {subtitle && <p className="text-sm italic text-muted">{subtitle}</p>}
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
