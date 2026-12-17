"use client";
import Link from "next/link";
import { Dialog } from "@/components/ui";
import { LegalDocument } from "./legal-document";
import { legalDoc } from "@/config/legal";
import { useLang } from "@/hooks/use-lang";

const T = { en: { open: "Open on a separate page", close: "Close" }, tr: { open: "Ayrı sayfada aç", close: "Kapat" } } as const;

/** Opens a written legal text on the spot (no navigation), in the current language, so nobody has to leave the form to read it. */
export function LegalDialog({ id, onClose }: { id: "kvkk" | "gizlilik" | null; onClose: () => void }) {
  const { lang } = useLang();
  const t = T[lang];
  const doc = id ? legalDoc(id, lang) : null;
  return (
    <Dialog open={!!doc} onClose={onClose} title={doc?.title ?? ""} wide>
      {doc && (
        <div className="space-y-4">
          {doc.note && <p className="text-sm italic text-muted">{doc.note}</p>}
          <LegalDocument doc={doc} headingLevel={3} />
          <div className="flex items-center justify-between gap-3 border-t border-forest/10 pt-4 text-sm">
            <Link href={doc.path} target="_blank" className="text-emerald underline">{t.open}</Link>
            <button type="button" onClick={onClose} className="rounded-xl border border-forest/15 px-4 py-2 font-medium text-forest hover:bg-mint/60">{t.close}</button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
