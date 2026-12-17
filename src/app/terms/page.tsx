import type { Metadata } from "next";
import { DocPage } from "@/components/layout/doc-page";
import { L } from "@/components/layout/l";
export const metadata: Metadata = { title: "Terms of Service / Kullanım Şartları" };

export default function Terms() {
  return (
    <DocPage title={{ en: "Terms of Service", tr: "Kullanım Şartları" }}>
      <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900"><L en="This is a plain-language template, not a legally reviewed document. Have it reviewed before launch." tr="Bu metin sade bir dille hazırlanmış bir şablondur, hukuken gözden geçirilmiş bir belge değildir. Yayına almadan önce kontrol ettirin." /></p>
      <h2><L en="The service" tr="Hizmet" /></h2>
      <p><L en="We provide QR tags and a web page that helps people open a WhatsApp conversation with you. We do not send, relay, store or read messages." tr="Size WhatsApp üzerinden ulaşılmasını sağlayan QR etiketleri ve bir web sayfası sunuyoruz. Mesajları göndermez, iletmez, saklamaz veya okumayız." /></p>
      <h2><L en="No delivery guarantee" tr="Teslim garantisi yoktur" /></h2>
      <p><L en="The service facilitates communication through third-party WhatsApp infrastructure. We cannot guarantee that WhatsApp opens, that a message is sent, delivered or read, or that a username link works on every device or account." tr="Hizmet, üçüncü taraf WhatsApp altyapısı üzerinden iletişimi kolaylaştırır. WhatsApp’ın açılacağını, bir mesajın gönderileceğini, iletileceğini veya okunacağını ya da bir kullanıcı adı bağlantısının her cihazda veya hesapta çalışacağını garanti edemeyiz." /></p>
      <h2><L en="Your responsibilities" tr="Sorumluluklarınız" /></h2>
      <ul>
        <li><L en="Provide a username you own and keep it current." tr="Size ait bir kullanıcı adı girin ve güncel tutun." /></li>
        <li><L en="Do not use the service for harassment, spam, fraud or anything unlawful." tr="Hizmeti taciz, spam, dolandırıcılık veya hukuka aykırı hiçbir amaçla kullanmayın." /></li>
        <li><L en="Keep activation and transfer codes private." tr="Aktivasyon ve devir kodlarınızı gizli tutun." /></li>
      </ul>
      <h2><L en="Suspension" tr="Askıya alma" /></h2>
      <p><L en="We may suspend a QR that is reported for abuse or used against these terms." tr="Kötüye kullanım nedeniyle bildirilen veya bu şartlara aykırı kullanılan bir QR’ı askıya alabiliriz." /></p>
      <h2><L en="Independence" tr="Bağımsızlık" /></h2>
      <p><L en="This service is independent and is not affiliated with, endorsed by or sponsored by WhatsApp or Meta." tr="Bu hizmet bağımsızdır; WhatsApp veya Meta ile bağlantılı değildir, onlar tarafından onaylanmamış veya desteklenmemiştir." /></p>
    </DocPage>
  );
}
