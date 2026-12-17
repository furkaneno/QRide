import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "Gizlilik Politikası / Privacy Policy", description: "QRwith Gizlilik Politikası ve İngilizce çevirisi: hangi bilgileri topluyoruz, nerede tutuyoruz ve telefon numaranız nasıl korunuyor." };

export default function Page() {
  return <LegalPage id="gizlilik" />;
}
