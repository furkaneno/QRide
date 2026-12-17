import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { L } from "@/components/layout/l";
import { SITE } from "@/config/site";
export const metadata: Metadata = { title: "Contact / İletişim" };

export default function Contact() {
  return (
    <DocPage title={{ en: "Contact", tr: "İletişim" }}>
      <p><L en="Questions about orders, activation or your account? Email us at " tr="Siparişler, aktivasyon veya hesabınızla ilgili sorularınız mı var? Bize e-posta gönderin: " /><a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.</p>
      {process.env.NEXT_PUBLIC_CONTACT_EMAIL ? null : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Placeholder address. Set NEXT_PUBLIC_CONTACT_EMAIL before launch.</p>}
      <p><L en="To report someone misusing a QR code, use the " tr="Bir QR kodunun kötüye kullanıldığını bildirmek için " /><a href="/report"><L en="abuse report page" tr="kötüye kullanım bildirim sayfasını" /></a><L en="." tr=" kullanın." /></p>
    </DocPage>
  );
}
