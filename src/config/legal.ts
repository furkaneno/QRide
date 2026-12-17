/**
 * Written legal texts (Turkish). One source for the /kvkk and /gizlilik pages and for the viewer that opens from the
 * account-creation checkbox. `backticks` render as code, e-mail addresses become mailto links.
 * Have a lawyer review these before launch, and keep them in line with what the app really stores.
 */
export type LegalItem = { lead?: string; text: string };
export type LegalBlock = { p: string } | { ul: LegalItem[] };
export interface LegalSection { heading: string; blocks: LegalBlock[] }
export type LegalLang = "tr" | "en";
export interface LegalDoc { id: "kvkk" | "gizlilik"; lang: LegalLang; title: string; path: string; /** Shown under the title of a translation. */ note?: string; sections: LegalSection[] }

export const LEGAL_EMAIL = "uzunabdullahfurkan34@gmail.com";

export const KVKK: LegalDoc = {
  id: "kvkk",
  lang: "tr",
  title: "KVKK Aydınlatma Metni",
  path: "/kvkk",
  sections: [
    {
      heading: "1. Veri Sorumlusu",
      blocks: [
        { p: "6698 sayılı Kişisel Verilerin Korunması Kanunu (“KVKK”) uyarınca, kişisel verileriniz veri sorumlusu sıfatıyla Furkan Uzunabdullah / Kurucu (“QRwith”) tarafından aşağıda açıklanan kapsamda işlenmektedir." },
        { p: "Adres: İstanbul / Bağcılar" },
        { p: `E-posta: ${LEGAL_EMAIL}` },
      ],
    },
    {
      heading: "2. İşlenen Kişisel Veriler ve Nerede Tutulduğu",
      blocks: [
        { p: "QRwith platformunu kullanmanız halinde yalnızca hizmetin çalışması için zorunlu olan aşağıdaki veriler işlenmekte ve bulut veritabanı altyapısında saklanmaktadır:" },
        {
          ul: [
            { lead: "Kimlik ve İletişim Bilgileri (QR Sahipleri İçin):", text: "Hesap oluşturma sırasında paylaştığınız ad-soyad (veya görünen ad) ve e-posta adresi; kimlik doğrulama ve kullanıcı kaydı amacıyla Google Firebase Authentication ve Cloud Firestore (`users` koleksiyonu) üzerinde tutulur." },
            { lead: "QR Profil ve İletişim Yönlendirme Bilgileri:", text: "QR kodunuza tanımladığınız WhatsApp kullanıcı adı, isteğe bağlı görünen ad, araç/eşya takma adı, açıklama metni ve aktif/pasif durum bilgisi; QR okutulduğunda ziyaretçiye gösterilebilmesi amacıyla Cloud Firestore (`publicQr` ve `qrCodes` koleksiyonları) üzerinde saklanır." },
            { lead: "İşlem Güvenliği ve Aktivasyon Kayıtları:", text: "Tek kullanımlık aktivasyon/devir kodlarının şifrelenmiş özetleri (hash), aktivasyon zaman damgaları ve temel güvenlik işlem kayıtları Cloud Firestore (`activationCodes` ve `auditLogs` koleksiyonları) üzerinde tutulur." },
            { lead: "Ziyaretçi (QR Taratan Kullanıcı) Verileri:", text: "Bir QR kodu okutan ziyaretçilerden ad, soyad, telefon numarası veya üyelik bilgisi talep edilmez ve veritabanımızda saklanmaz. Ziyaretçinin yazdığı veya seçtiği mesaj metni sunucularımıza kaydedilmez; yalnızca kullanıcının kendi cihazındaki panoya kopyalanır ve WhatsApp uygulamasına yönlendirilir." },
          ],
        },
      ],
    },
    {
      heading: "3. Kişisel Verilerin İşlenme Amaçları ve Hukuki Sebepleri",
      blocks: [
        { p: "Kişisel verileriniz;" },
        {
          ul: [
            { text: "Kullanıcı hesabının oluşturulması, QR kod aktivasyonu ve sahiplik/devir işlemlerinin yürütülmesi," },
            { text: "QR kodu taratan kişilerin telefon numaranızı görmeden WhatsApp kullanıcı adınız üzerinden sizinle iletişime geçebilmesi," },
            { text: "Bilgi güvenliğinin sağlanması, yetkisiz erişim ve kötüye kullanımın önlenmesi" },
          ],
        },
        { p: "amaçlarıyla KVKK’nın 5. maddesinde belirtilen \"bir sözleşmenin kurulması veya ifasıyla doğrudan doğruya ilgili olması\", \"veri sorumlusunun meşru menfaatleri için veri işlenmesinin zorunlu olması\" ve gerekli hallerde \"açık rıza\" hukuki sebeplerine dayanılarak işlenmektedir." },
      ],
    },
    {
      heading: "4. Kişisel Verilerin Aktarılması",
      blocks: [
        { p: "Kişisel verileriniz üçüncü kişilere satılmaz veya pazarlama amacıyla paylaşılmaz. Verileriniz yalnızca hizmetin teknik olarak sunulabilmesi amacıyla barındırma (hosting), kimlik doğrulama ve veritabanı altyapı sağlayıcılarımız olan Google Firebase ve Vercel sunucularında (yurt dışı bulut altyapısında) barındırılmakta; ayrıca QR okutulduğunda ziyaretçinin cihazından WhatsApp platformuna yönlendirme gerçekleştirilmektedir." },
      ],
    },
    {
      heading: "5. Saklama Süresi ve Silme",
      blocks: [
        { p: "Kişisel verileriniz, hesabınız ve QR kaydınız aktif olduğu sürece saklanır. Hesabınızı silme veya verilerinizin kaldırılmasını talep etmeniz halinde ilgili kişisel verileriniz sistemlerimizden silinir veya anonim hale getirilir." },
      ],
    },
    {
      heading: "6. KVKK Kapsamındaki Haklarınız (Madde 11)",
      blocks: [
        { p: `KVKK’nın 11. maddesi uyarınca; kişisel verilerinizin işlenip işlenmediğini öğrenme, işlenmişse buna ilişkin bilgi talep etme, işlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme, yurt içinde veya yurt dışında aktarıldığı üçüncü kişileri bilme, eksik veya yanlış işlenmişse düzeltilmesini isteme, silinmesini veya yok edilmesini talep etme ve kanuna aykırı işleme sebebiyle zarara uğramanız hâlinde zararın giderilmesini talep etme haklarına sahipsiniz. Taleplerinizi ${LEGAL_EMAIL} adresine iletebilirsiniz.` },
      ],
    },
  ],
};

export const GIZLILIK: LegalDoc = {
  id: "gizlilik",
  lang: "tr",
  title: "Gizlilik Politikası",
  path: "/gizlilik",
  sections: [
    {
      heading: "1. Genel İlke",
      blocks: [
        { p: "QRwith olarak kullanıcılarımızın telefon numarası gizliliğini korumayı temel prensip ediniyoruz. Sistemimiz, QR kodu okutan kişilerin telefon numaranızı görmeden yalnızca belirlediğiniz WhatsApp kullanıcı adı üzerinden size ulaşabilmesi için tasarlanmıştır." },
      ],
    },
    {
      heading: "2. Hangi Bilgileri Topluyoruz ve Nerede Tutuyoruz?",
      blocks: [
        {
          ul: [
            { lead: "Hesap Bilgileri:", text: "QR kodunuzu aktifleştirirken verdiğiniz ad-soyad, e-posta adresi ve şifre bilgileriniz güvenli kimlik doğrulama altyapısı (Firebase Authentication) üzerinden şifrelenmiş olarak işlenir; şifreniz açık metin olarak tarafımızca görüntülenemez." },
            { lead: "QR Profil Bilgileri:", text: "QR kodunuza bağladığınız WhatsApp kullanıcı adı ve opsiyonel profil bilgileri, QR kodu okutulduğunda ziyaretçiye yönlendirme yapılabilmesi için Google Cloud Firestore veritabanında saklanır. Dilediğiniz zaman panelinizden QR kodunuzu pasife alabilir veya kullanıcı adınızı güncelleyebilirsiniz." },
            { lead: "Mesaj İçerikleri:", text: "Ziyaretçilerin QR ekranında seçtiği veya yazdığı mesajlar QRwith sunucularına kaydedilmez ve okunmaz. Mesaj yalnızca ziyaretçinin kendi cihazında panoya kopyalanır ve gönderim işlemi tamamen ziyaretçi ile QR sahibi arasında WhatsApp uygulaması üzerinde gerçekleşir." },
          ],
        },
      ],
    },
    {
      heading: "3. Çerezler ve Yerel Depolama (Local Storage)",
      blocks: [
        { p: "Platformumuzda reklam veya üçüncü taraf takip çerezleri kullanılmamaktadır. Yalnızca oturumunuzun açık kalması, güvenlik doğrulamaları ve dil tercihiniz gibi teknik olarak zorunlu tarayıcı depolama verileri kullanılmaktadır." },
      ],
    },
    {
      heading: "4. Üçüncü Taraf Hizmetler",
      blocks: [
        { p: "Web uygulamamız Vercel, kimlik doğrulama ve veritabanı hizmetlerimiz Google Firebase altyapısı üzerinde çalışmaktadır. QR tarama sonrasında gerçekleşen mesajlaşma süreci WhatsApp platformunun kendi gizlilik ve kullanım koşullarına tabidir." },
      ],
    },
    {
      heading: "5. Güvenlik ve İletişim",
      blocks: [
        { p: `Verilerinize yetkisiz erişimi önlemek amacıyla erişim kuralları ve şifreleme standartları uygulanmaktadır. Gizlilik politikamız veya verilerinizin silinmesiyle ilgili her türlü talebiniz için ${LEGAL_EMAIL} üzerinden bizimle iletişime geçebilirsiniz.` },
      ],
    },
  ],
};

/* ------------------------------------------------------------------------------------------------------------------ */
/* English translations. The Turkish texts above are the originals; keep both in step when you edit either.            */
/* ------------------------------------------------------------------------------------------------------------------ */
const TRANSLATION_NOTE = "English translation of the Turkish original.";

export const KVKK_EN: LegalDoc = {
  id: "kvkk",
  lang: "en",
  title: "KVKK Privacy Notice",
  path: "/kvkk",
  note: TRANSLATION_NOTE,
  sections: [
    {
      heading: "1. Data Controller",
      blocks: [
        { p: "In accordance with Law No. 6698 on the Protection of Personal Data (“KVKK”), your personal data is processed by Furkan Uzunabdullah / Founder (“QRwith”), as the data controller, within the scope described below." },
        { p: "Address: İstanbul / Bağcılar" },
        { p: `Email: ${LEGAL_EMAIL}` },
      ],
    },
    {
      heading: "2. Personal Data Processed and Where It Is Kept",
      blocks: [
        { p: "When you use the QRwith platform, only the following data, which is necessary for the service to work, is processed and stored on cloud database infrastructure:" },
        {
          ul: [
            { lead: "Identity and Contact Information (for QR owners):", text: "The full name (or display name) and email address you share when creating an account are kept for authentication and user registration on Google Firebase Authentication and Cloud Firestore (`users` collection)." },
            { lead: "QR Profile and Contact Routing Information:", text: "The WhatsApp username you assign to your QR code, an optional display name, a vehicle/item nickname, a description text and the active/inactive status are stored on Cloud Firestore (`publicQr` and `qrCodes` collections) so that they can be shown to visitors when the QR is scanned." },
            { lead: "Transaction Security and Activation Records:", text: "Encrypted digests (hashes) of one-time activation/transfer codes, activation timestamps and basic security transaction logs are kept on Cloud Firestore (`activationCodes` and `auditLogs` collections)." },
            { lead: "Visitor (QR Scanner) Data:", text: "Visitors who scan a QR code are not asked for their first name, last name, phone number or membership information, and none of it is stored in our database. The message text that a visitor writes or selects is not recorded on our servers; it is only copied to the clipboard of the user’s own device and the visitor is redirected to the WhatsApp application." },
          ],
        },
      ],
    },
    {
      heading: "3. Purposes of Processing and Legal Grounds",
      blocks: [
        { p: "Your personal data is processed for the purposes of;" },
        {
          ul: [
            { text: "Creating the user account, carrying out QR code activation and ownership/transfer processes," },
            { text: "Allowing people who scan the QR code to contact you through your WhatsApp username without seeing your phone number," },
            { text: "Ensuring information security and preventing unauthorized access and misuse" },
          ],
        },
        { p: "on the legal grounds set out in Article 5 of the KVKK: \"it is directly related to the establishment or performance of a contract\", \"processing is necessary for the legitimate interests of the data controller\" and, where required, \"explicit consent\"." },
      ],
    },
    {
      heading: "4. Transfer of Personal Data",
      blocks: [
        { p: "Your personal data is not sold to third parties or shared for marketing purposes. Your data is hosted only so that the service can be provided technically, on the servers of our hosting, authentication and database infrastructure providers, Google Firebase and Vercel (cloud infrastructure located abroad); in addition, when a QR code is scanned, the visitor is redirected from their device to the WhatsApp platform." },
      ],
    },
    {
      heading: "5. Retention Period and Deletion",
      blocks: [
        { p: "Your personal data is kept for as long as your account and QR record are active. If you delete your account or request the removal of your data, the relevant personal data is deleted from our systems or anonymized." },
      ],
    },
    {
      heading: "6. Your Rights Under the KVKK (Article 11)",
      blocks: [
        { p: `Under Article 11 of the KVKK, you have the right to: learn whether your personal data is processed; request information if it has been processed; learn the purpose of processing and whether it is used in accordance with its purpose; know the third parties to whom it is transferred within the country or abroad; request correction if it is incomplete or inaccurate; request its deletion or destruction; and request compensation for damages arising from unlawful processing. You can send your requests to ${LEGAL_EMAIL}.` },
      ],
    },
  ],
};

export const GIZLILIK_EN: LegalDoc = {
  id: "gizlilik",
  lang: "en",
  title: "Privacy Policy",
  path: "/gizlilik",
  note: TRANSLATION_NOTE,
  sections: [
    {
      heading: "1. General Principle",
      blocks: [
        { p: "At QRwith, protecting the phone number privacy of our users is a core principle. Our system is designed so that people who scan the QR code can reach you only through the WhatsApp username you have chosen, without seeing your phone number." },
      ],
    },
    {
      heading: "2. What Information Do We Collect and Where Do We Keep It?",
      blocks: [
        {
          ul: [
            { lead: "Account Information:", text: "The full name, email address and password you provide when activating your QR code are processed in encrypted form through the secure authentication infrastructure (Firebase Authentication); we cannot view your password in plain text." },
            { lead: "QR Profile Information:", text: "The WhatsApp username you connect to your QR code and optional profile information are stored in the Google Cloud Firestore database so that visitors can be redirected when the QR code is scanned. You can deactivate your QR code or update your username from your dashboard at any time." },
            { lead: "Message Contents:", text: "Messages that visitors select or write on the QR screen are not saved to or read by QRwith servers. The message is only copied to the clipboard on the visitor’s own device, and sending takes place entirely between the visitor and the QR owner within the WhatsApp application." },
          ],
        },
      ],
    },
    {
      heading: "3. Cookies and Local Storage",
      blocks: [
        { p: "No advertising or third-party tracking cookies are used on our platform. Only technically necessary browser storage data, such as keeping your session open, security verifications and your language preference, is used." },
      ],
    },
    {
      heading: "4. Third-Party Services",
      blocks: [
        { p: "Our web application runs on Vercel, and our authentication and database services run on Google Firebase infrastructure. The messaging process that takes place after a QR scan is subject to WhatsApp’s own privacy policy and terms of use." },
      ],
    },
    {
      heading: "5. Security and Contact",
      blocks: [
        { p: `Access rules and encryption standards are applied to prevent unauthorized access to your data. For any request regarding our privacy policy or the deletion of your data, you can contact us at ${LEGAL_EMAIL}.` },
      ],
    },
  ],
};

export const LEGAL_DOCS = { kvkk: { tr: KVKK, en: KVKK_EN }, gizlilik: { tr: GIZLILIK, en: GIZLILIK_EN } } as const;

/** The text in the visitor's language. */
export const legalDoc = (id: "kvkk" | "gizlilik", lang: LegalLang): LegalDoc => LEGAL_DOCS[id][lang];
