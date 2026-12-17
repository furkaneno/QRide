import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { L } from "@/components/layout/l";
import { SITE } from "@/config/site";
export const metadata: Metadata = { title: "Report abuse / Kötüye kullanımı bildir" };

export default async function Report({ searchParams }: { searchParams: Promise<{ qr?: string }> }) {
  const { qr } = await searchParams;
  const safe = qr && /^[A-Z0-9]{12}$/.test(qr) ? qr : "";
  const subject = encodeURIComponent(`Abuse report${safe ? ` for QR ${safe}` : ""}`);
  return (
    <DocPage title={{ en: "Report abuse", tr: "Kötüye kullanımı bildir" }}>
      <p><L en="If a QR code is being used to harass, scam or harm someone, tell us. An administrator can suspend it." tr="Bir QR kodu birini taciz etmek, dolandırmak veya zarar vermek için kullanılıyorsa bize bildirin. Bir yönetici onu askıya alabilir." /></p>
      <p><L en="Email " tr="E-posta gönderin: " /><a href={`mailto:${SITE.contactEmail}?subject=${subject}`}>{SITE.contactEmail}</a> {safe ? <L en={<>and mention QR <code>{safe}</code>.</>} tr={<>ve QR <code>{safe}</code> numarasını belirtin.</>} /> : <L en="and include the QR code identifier or link." tr="ve QR kodunun numarasını veya bağlantısını ekleyin." />} <L en="Describe what happened. Do not send passwords or phone numbers." tr="Ne olduğunu anlatın. Şifre veya telefon numarası göndermeyin." /></p>
      <p><L en="In an emergency, contact your local emergency services first." tr="Acil bir durumda önce yerel acil durum hizmetlerini arayın." /></p>
    </DocPage>
  );
}
