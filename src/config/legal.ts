/**
 * Written legal texts (Turkish). One source for the /kvkk and /gizlilik pages and for the viewer that opens from the
 * account-creation checkbox. `backticks` render as code, e-mail addresses become mailto links.
 * Have a lawyer review these before launch, and keep them in line with what the app really stores.
 */
export type LegalItem = { lead?: string; text: string };
export type LegalBlock = { p: string } | { ul: LegalItem[] };
export interface LegalSection { heading: string; blocks: LegalBlock[] }
export interface LegalDoc { id: "kvkk" | "gizlilik"; title: string; path: string; sections: LegalSection[] }

export const LEGAL_EMAIL = "uzunabdullahfurkan34@gmail.com";

export const KVKK: LegalDoc = {
  id: "kvkk",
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

export const LEGAL_DOCS = { kvkk: KVKK, gizlilik: GIZLILIK } as const;
