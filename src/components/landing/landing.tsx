"use client";
import Link from "next/link";
import { Check, ChevronDown, Lock, MessageSquareText, QrCode, Repeat, Smartphone, ToggleRight, UserRoundCog } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { LangToggle, SiteFooter } from "@/components/layout/site-chrome";
import { linkButtonClass } from "@/components/ui";
import { dict } from "@/config/i18n";
import { useLang } from "@/hooks/use-lang";
import { useAuth } from "@/hooks/use-auth";
import { HeroMockup } from "./hero-mockup";

const FEATURE_ICONS = [QrCode, UserRoundCog, MessageSquareText, MessageSquareText, ToggleRight, Repeat, Smartphone];

export function Landing() {
  const { lang } = useLang();
  const { user } = useAuth();
  const t = dict[lang];
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-forest/10 bg-paper/90 pt-safe backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm font-medium text-ink md:flex"><a href="#how" className="hover:text-emerald">{t.nav.how}</a><a href="#faq" className="hover:text-emerald">{t.nav.faq}</a></nav>
          <div className="flex items-center gap-2"><LangToggle /><Link href={user ? "/dashboard" : "/login"} className={linkButtonClass("secondary")}>{user ? t.nav.dashboard : t.nav.login}</Link></div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-12 md:grid-cols-[1.05fr_1fr] md:pt-20">
          <div className="space-y-6">
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-forest sm:text-5xl">{t.hero.title}</h1>
            <p className="max-w-xl text-lg text-muted">{t.hero.sub}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/activate" className={linkButtonClass("primary", "lg")}>{t.hero.cta}</Link>
              <a href="#how" className={linkButtonClass("secondary", "lg")}>{t.hero.secondary}</a>
            </div>
          </div>
          <div className="pb-8"><HeroMockup /></div>
        </section>

        <section className="bg-white py-20" id="about">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 md:grid-cols-2">
            <div className="space-y-3"><h2 className="text-2xl font-semibold tracking-tight text-forest sm:text-3xl">{t.problem.title}</h2><p className="text-muted">{t.problem.body}</p></div>
            <div className="space-y-3 rounded-3xl bg-mint p-8"><h2 className="text-2xl font-semibold tracking-tight text-forest sm:text-3xl">{t.solution.title}</h2><p className="text-ink/80">{t.solution.body}</p></div>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="mb-10 text-2xl font-semibold tracking-tight text-forest sm:text-3xl">{t.how.title}</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {t.how.steps.map((s, i) => (
              <li key={s.t} className="rounded-2xl border border-forest/10 bg-white p-6 shadow-card">
                <span className="mb-4 grid h-9 w-9 place-items-center rounded-full bg-forest text-sm font-semibold text-lime">{i + 1}</span>
                <h3 className="font-semibold text-forest">{s.t}</h3><p className="mt-1 text-sm text-muted">{s.d}</p>
              </li>))}
          </ol>
        </section>

        <section className="bg-forest py-20 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-[1fr_1.2fr]">
            <h2 className="flex items-start gap-3 text-2xl font-semibold tracking-tight sm:text-3xl"><Lock className="mt-1 h-7 w-7 shrink-0 text-lime" />{t.privacy.title}</h2>
            <ul className="space-y-3">{t.privacy.items.map((i) => <li key={i} className="flex gap-3 text-white/90"><Check className="mt-0.5 h-5 w-5 shrink-0 text-lime" />{i}</li>)}</ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="mb-8 text-2xl font-semibold tracking-tight text-forest sm:text-3xl">{t.features.title}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {t.features.items.map((f, i) => { const Icon = FEATURE_ICONS[i] ?? QrCode; return <li key={f} className="flex items-start gap-3 rounded-xl bg-white p-4 ring-1 ring-forest/10"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-emerald" /><span className="text-sm">{f}</span></li>; })}
          </ul>
        </section>

        <section id="faq" className="mx-auto max-w-3xl px-5 pb-24">
          <h2 className="mb-6 text-2xl font-semibold tracking-tight text-forest sm:text-3xl">{t.faq.title}</h2>
          <div className="divide-y divide-forest/10 rounded-2xl border border-forest/10 bg-white">
            {t.faq.items.map((f) => (
              <details key={f.q} className="group p-5"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-forest">{f.q}<ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" /></summary><p className="mt-3 text-sm text-muted">{f.a}</p></details>))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
