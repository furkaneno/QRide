"use client";
import Link from "next/link";
import { useLang } from "@/hooks/use-lang";
import { SITE } from "@/config/site";
import { Logo } from "./logo";
import { cn } from "@/lib/utils";

export function LangToggle({ light = false }: { light?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div className={cn("inline-flex rounded-lg p-0.5 text-xs font-medium", light ? "bg-white/10" : "bg-forest/5")} role="group" aria-label="Language">
      {(["en", "tr"] as const).map((l) => (
        <button key={l} onClick={() => setLang(l)} aria-pressed={lang === l}
          className={cn("rounded-md px-2.5 py-1 uppercase", lang === l ? "bg-white text-forest shadow-sm" : light ? "text-white/70" : "text-muted")}>{l}</button>
      ))}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-forest/10 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-xs text-sm text-muted">{SITE.name} is an independent product and is not affiliated with, endorsed by, or sponsored by WhatsApp or Meta.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink" aria-label="Footer">
          <Link href="/#about" className="hover:text-emerald">About</Link>
          <Link href="/kvkk" className="hover:text-emerald">KVKK Aydınlatma Metni</Link>
          <Link href="/gizlilik" className="hover:text-emerald">Gizlilik Politikası</Link>
          <Link href="/terms" className="hover:text-emerald">Terms of Service</Link>
          <Link href="/report" className="hover:text-emerald">Report abuse</Link>
          <Link href="/contact" className="hover:text-emerald">Contact</Link>
        </nav>
      </div>
      <div className="border-t border-forest/10 py-4 text-center text-xs text-muted">© {new Date().getFullYear()} {SITE.name}. All rights reserved.</div>
    </footer>
  );
}
