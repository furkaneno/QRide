"use client";
import Link from "next/link";
import { useLang } from "@/hooks/use-lang";
import { SITE } from "@/config/site";
import { Segmented } from "@/components/ui/segmented";
import { Logo } from "./logo";

export function LangToggle({ light = false }: { light?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <Segmented ariaLabel="Language" size="sm" uppercase light={light} value={lang} onChange={setLang}
      options={[{ value: "en", label: "en" }, { value: "tr", label: "tr" }]} />
  );
}

const FOOTER = {
  en: {
    disclaimer: `${SITE.name} is an independent product and is not affiliated with, endorsed by, or sponsored by WhatsApp or Meta.`,
    about: "About", kvkk: "KVKK Privacy Notice", privacy: "Privacy Policy", terms: "Terms of Service", report: "Report abuse", contact: "Contact", nav: "Footer",
    rights: "All rights reserved.", developed: "Developed by",
  },
  tr: {
    disclaimer: `${SITE.name} bağımsız bir üründür; WhatsApp veya Meta ile bağlantılı değildir, onlar tarafından onaylanmamış veya desteklenmemiştir.`,
    about: "Hakkında", kvkk: "KVKK Aydınlatma Metni", privacy: "Gizlilik Politikası", terms: "Kullanım Şartları", report: "Kötüye kullanımı bildir", contact: "İletişim", nav: "Alt menü",
    rights: "Tüm hakları saklıdır.", developed: "Geliştiren",
  },
} as const;

export function SiteFooter() {
  const { lang } = useLang();
  const t = FOOTER[lang];
  return (
    <footer className="border-t border-forest/10 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-xs text-sm text-muted">{t.disclaimer}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink" aria-label={t.nav}>
          <Link href="/#about" className="hover:text-emerald">{t.about}</Link>
          <Link href="/kvkk" className="hover:text-emerald">{t.kvkk}</Link>
          <Link href="/gizlilik" className="hover:text-emerald">{t.privacy}</Link>
          <Link href="/terms" className="hover:text-emerald">{t.terms}</Link>
          <Link href="/report" className="hover:text-emerald">{t.report}</Link>
          <Link href="/contact" className="hover:text-emerald">{t.contact}</Link>
        </nav>
      </div>
      <div className="space-y-1 border-t border-forest/10 py-4 text-center text-xs text-muted">
        <p>© {new Date().getFullYear()} {SITE.name}. {t.rights}</p>
        <p>{t.developed} <span translate="no">@FurkanUzunabdullah</span></p>
      </div>
    </footer>
  );
}
