"use client";
import { DocPage } from "@/components/layout/doc-page";
import { LegalDocument } from "./legal-document";
import { legalDoc } from "@/config/legal";
import { useLang } from "@/hooks/use-lang";

/** /kvkk and /gizlilik: the whole text, in the language chosen with the EN / TR switch. */
export function LegalPage({ id }: { id: "kvkk" | "gizlilik" }) {
  const { lang } = useLang();
  const doc = legalDoc(id, lang);
  return (
    <DocPage title={doc.title} subtitle={doc.note}>
      <LegalDocument doc={doc} />
    </DocPage>
  );
}
