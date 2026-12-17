"use client";
import type { ReactNode } from "react";
import { useLang } from "@/hooks/use-lang";

/** Shows the English or the Turkish version of a piece of content, following the visitor's language switch. */
export function L({ en, tr }: { en: ReactNode; tr: ReactNode }) {
  const { lang } = useLang();
  return <>{lang === "tr" ? tr : en}</>;
}
