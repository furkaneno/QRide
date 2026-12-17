import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/legal-page";

export const metadata: Metadata = { title: "KVKK Aydınlatma Metni / KVKK Privacy Notice", description: "QRwith KVKK Aydınlatma Metni ve İngilizce çevirisi: kişisel verilerin işlenmesi, saklanması ve haklarınız." };

export default function Page() {
  return <LegalPage id="kvkk" />;
}
