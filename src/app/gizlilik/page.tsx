import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { LegalDocument } from "@/components/legal/legal-document";
import { GIZLILIK } from "@/config/legal";

export const metadata: Metadata = { title: "Gizlilik Politikası", description: "QRwith Gizlilik Politikası: hangi bilgileri topluyoruz, nerede tutuyoruz ve telefon numaranız nasıl korunuyor." };

export default function Page() {
  return (
    <DocPage title={GIZLILIK.title}>
      <LegalDocument doc={GIZLILIK} />
    </DocPage>
  );
}
