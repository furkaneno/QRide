import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { LegalDocument } from "@/components/legal/legal-document";
import { KVKK } from "@/config/legal";

export const metadata: Metadata = { title: "KVKK Aydınlatma Metni", description: "QRwith KVKK Aydınlatma Metni: kişisel verilerin işlenmesi, saklanması ve haklarınız." };

export default function Page() {
  return (
    <DocPage title={KVKK.title}>
      <LegalDocument doc={KVKK} />
    </DocPage>
  );
}
