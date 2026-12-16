"use client";
import { useLang } from "@/hooks/use-lang";
import { DASH } from "@/config/dashboard-i18n";

/** Dashboard texts + the matching date locale for the current language. */
export function useDash() {
  const { lang } = useLang();
  return { t: DASH[lang], lang, locale: lang === "tr" ? "tr-TR" : undefined };
}
