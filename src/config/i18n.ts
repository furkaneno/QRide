import type { Lang } from "./site";

type Dict = {
  nav: { how: string; faq: string; cta: string; login: string; dashboard: string };
  hero: { title: string; sub: string; cta: string; secondary: string };
  problem: { title: string; body: string };
  solution: { title: string; body: string };
  how: { title: string; steps: { t: string; d: string }[] };
  privacy: { title: string; items: string[] };
  features: { title: string; items: string[] };
  faq: { title: string; items: { q: string; a: string }[] };
  pub: Record<string, string>;
};

export const dict: Record<Lang, Dict> = {
  en: {
    nav: { how: "How it works", faq: "FAQ", cta: "Activate your QR", login: "Log in", dashboard: "My account" },
    hero: {
      title: "Your phone number is private. Your vehicle doesn't have to be unreachable.",
      sub: "A smarter way to stay reachable through your vehicle. Let people contact you through WhatsApp without displaying your personal phone number.",
      cta: "Activate your QR", secondary: "How it works",
    },
    problem: { title: "A phone number on a windshield is a risk", body: "Parking cards show your number to everyone who walks past: strangers, advertisers, anyone with a camera. Many people leave no note at all rather than expose it, and then nobody can reach them when it matters." },
    solution: { title: "One scan. A private way to reach you.", body: "A QR tag inside your windshield opens a simple page. The visitor picks a ready-made message or writes their own, then continues in WhatsApp. They press Send themselves. Your number never appears on our site, and we never ask for it." },
    how: { title: "How it works", steps: [
      { t: "Activate your QR", d: "Scan your tag, sign in and enter the code from the insert in the box together with your WhatsApp username." },
      { t: "Place it in your vehicle", d: "Stick the tag inside the windshield or place the acrylic card on the dashboard where it can be scanned." },
      { t: "Receive messages in WhatsApp", d: "Visitors reach you through your normal WhatsApp app. You decide whether the QR stays active." },
    ] },
    privacy: { title: "Privacy by design", items: [
      "Your phone number is not collected.", "Your phone number is not displayed on our website.", "No messaging account is required on our platform.", "Visitors contact you using WhatsApp.", "You control whether your QR remains active." ] },
    features: { title: "What you get", items: ["Unique, unguessable QR identity", "Change your username any time, the printed QR keeps working", "Ready-to-send messages", "Custom message support", "Activate and deactivate in one tap", "Secure vehicle transfer when you sell", "Works in any mobile browser"] },
    faq: { title: "Questions", items: [
      { q: "Does my phone number become visible?", a: "We never collect or show it. Whether WhatsApp shows your number to someone you chat with depends on your WhatsApp privacy settings and username setup. Creating a WhatsApp username is the best way to keep it private." },
      { q: "Does the visitor need an account on this website?", a: "No. Visitors scan, choose a message and continue in WhatsApp. No sign-up, no email, no phone number." },
      { q: "Does the visitor need WhatsApp?", a: "Yes, messages are sent through WhatsApp. If it can't be opened, the page lets them copy your username and message." },
      { q: "Do I need to install an application?", a: "No. You manage your QR in the browser. You only need WhatsApp, which you already use." },
      { q: "Can I change my WhatsApp username?", a: "Yes. Update it in your dashboard. The physical QR code stays the same." },
      { q: "Can I deactivate my QR?", a: "Yes, any time. Scanners then see a polite inactive page. Reactivate whenever you like." },
      { q: "Does this service charge per message?", a: "No. We don't send or relay messages. They travel through WhatsApp between the visitor and you." },
    ] },
    pub: {
      title: "Contact the vehicle owner", sub: "Choose a message or write your own message. Continue through WhatsApp.",
      private: "Owner's phone number stays private", custom: "Write your own message", placeholder: "Type your message", chars: "characters",
      cont: "Open WhatsApp", note: "You will press Send yourself in WhatsApp. Nothing is sent automatically.",
      privacyNote: "Your phone number may be visible to the recipient depending on your WhatsApp privacy settings. For additional privacy, consider creating your own WhatsApp username.",
      pickMessage: "Choose a message or write your own.", empty: "Please write a message first.",
      fallbackTitle: "WhatsApp didn't open?", copyUser: "Copy username", copyMsg: "Copy message", retry: "Try again",
      noLinkTitle: "Search for the username in WhatsApp",
      noLinkBody: "Open WhatsApp, start a new chat, search for this username and paste your message.",
      noLinkCopied: "Your message is copied. Open WhatsApp, search the username above and paste it.",
      ownerLogin: "Are you the owner? Log in to turn it back on.",
      copiedNotice: "Message copied to your clipboard.", copyFailedNotice: "Couldn't copy automatically. Tap “Copy message” below.",
      hintChat: "Opening your chat with the message filled in. Press Send in WhatsApp.",
      hintUserWait: "Opening your chat with {user}… paste your message and press Send.",
      hintUserOk: "Message copied. Your chat with {user} is opening: paste the message and press Send.",
      hintUserFail: "Tap “Copy message” below, then paste it in your chat with {user} and press Send.",
      openHome: "Open WhatsApp home",
      hintAppWait: "Opening WhatsApp… then search for {user} and paste your message.",
      hintAppOk: "Message copied. In WhatsApp, search for {user} and paste the message.",
      hintAppFail: "Tap “Copy message” below, then in WhatsApp search for {user} and paste it.",
      sentinel: "We can't confirm delivery. WhatsApp handles the message from here.",
      inactiveTitle: "This QR is currently inactive", inactiveBody: "The owner has paused contact through this code. Please try again later.",
      suspendedTitle: "This QR is unavailable", suspendedBody: "Contact through this code has been suspended.",
      notFoundTitle: "QR code not found", notFoundBody: "This link doesn't match any code. Check that you scanned the full QR.",
      unclaimedTitle: "This QR isn't activated yet", unclaimedBody: "Nobody has connected a WhatsApp username to this code yet. If this is your tag, activate it to start using it.", activate: "Activate QR",
      errorTitle: "Couldn't load this page", errorBody: "Check your connection and try again.", reload: "Reload",
      copied: "Copied", report: "Report misuse", independent: "Independent service, not affiliated with WhatsApp or Meta.",
    },
  },
  tr: {
    nav: { how: "Nasıl çalışır", faq: "SSS", cta: "QR'ı Aktive Et", login: "Giriş yap", dashboard: "Hesabım" },
    hero: {
      title: "Telefon numaranız gizli kalsın, aracınız ulaşılabilir olsun.",
      sub: "Aracınız üzerinden ulaşılabilir kalmanın akıllı yolu. İnsanlar kişisel telefon numaranızı görmeden size WhatsApp üzerinden ulaşsın.",
      cta: "QR'ı Aktive Et", secondary: "Nasıl çalışır",
    },
    problem: { title: "Ön camdaki telefon numarası risktir", body: "Park kartları numaranızı önünden geçen herkese gösterir: yabancılara, reklamcılara, kamerası olan herkese. Pek çok kişi numarasını göstermemek için hiç not bırakmaz, sonra da gerektiğinde kimse ulaşamaz." },
    solution: { title: "Tek tarama. Size ulaşmanın özel yolu.", body: "Ön camın içindeki QR etiketi basit bir sayfa açar. Ziyaretçi hazır bir mesaj seçer veya kendi mesajını yazar, sonra WhatsApp'ta devam eder. Gönder tuşuna kendisi basar. Numaranız sitemizde görünmez, biz de hiçbir zaman istemeyiz." },
    how: { title: "Nasıl çalışır", steps: [
      { t: "QR'ınızı etkinleştirin", d: "Etiketinizi tarayın, giriş yapın ve kutudaki karttan aldığınız kodu WhatsApp kullanıcı adınızla birlikte girin." },
      { t: "Aracınıza yerleştirin", d: "Etiketi ön camın içine yapıştırın veya akrilik kartı taranabilecek şekilde torpidoya koyun." },
      { t: "Mesajları WhatsApp'ta alın", d: "Ziyaretçiler size normal WhatsApp uygulamanız üzerinden ulaşır. QR'ın açık kalıp kalmayacağına siz karar verirsiniz." },
    ] },
    privacy: { title: "Tasarımdan gelen gizlilik", items: [
      "Telefon numaranız toplanmaz.", "Telefon numaranız web sitemizde gösterilmez.", "Platformumuzda mesajlaşma hesabı gerekmez.", "Ziyaretçiler size WhatsApp ile ulaşır.", "QR'ınızın açık kalıp kalmayacağını siz belirlersiniz." ] },
    features: { title: "Neler sunuyoruz", items: ["Benzersiz, tahmin edilemez QR kimliği", "Kullanıcı adınızı istediğiniz zaman değiştirin, basılı QR çalışmaya devam eder", "Hazır mesajlar", "Özel mesaj desteği", "Tek dokunuşla açma ve kapatma", "Aracı satarken güvenli devir", "Her mobil tarayıcıda çalışır"] },
    faq: { title: "Sık sorulanlar", items: [
      { q: "Telefon numaram görünür mü?", a: "Numaranızı asla toplamayız ve göstermeyiz. WhatsApp'ın numaranızı sohbet ettiğiniz kişiye gösterip göstermemesi WhatsApp gizlilik ayarlarınıza ve kullanıcı adı kurulumunuza bağlıdır. WhatsApp kullanıcı adı oluşturmak gizliliği korumanın en iyi yoludur." },
      { q: "Ziyaretçinin bu sitede hesabı olması gerekir mi?", a: "Hayır. Ziyaretçi tarar, mesaj seçer ve WhatsApp'ta devam eder. Kayıt, e-posta veya telefon numarası gerekmez." },
      { q: "Ziyaretçinin WhatsApp'ı olması gerekir mi?", a: "Evet, mesajlar WhatsApp üzerinden gider. Açılamazsa sayfa kullanıcı adınızı ve mesajı kopyalama imkânı verir." },
      { q: "Uygulama yüklemem gerekir mi?", a: "Hayır. QR'ınızı tarayıcıdan yönetirsiniz. Yalnızca zaten kullandığınız WhatsApp gerekir." },
      { q: "WhatsApp kullanıcı adımı değiştirebilir miyim?", a: "Evet. Panelden güncelleyin. Fiziksel QR kod aynı kalır." },
      { q: "QR'ımı devre dışı bırakabilir miyim?", a: "Evet, istediğiniz zaman. Tarayanlar nazik bir pasif sayfa görür. İstediğinizde yeniden açın." },
      { q: "Mesaj başına ücret var mı?", a: "Hayır. Mesaj göndermeyiz ve aktarmayız. Mesajlar ziyaretçi ile sizin aranızda WhatsApp üzerinden gider." },
    ] },
    pub: {
      title: "Araç sahibiyle iletişime geçin", sub: "Bir mesaj seçin veya kendi mesajınızı yazın. WhatsApp üzerinden devam edin.",
      private: "Araç sahibinin telefon numarası gizli", custom: "Kendi mesajımı yazayım", placeholder: "Mesajınızı yazın", chars: "karakter",
      cont: "WhatsApp'ı Aç", note: "Gönder tuşuna WhatsApp'ta kendiniz basacaksınız. Hiçbir şey otomatik gönderilmez.",
      privacyNote: "Kendi telefon numaranızın da görünmemesi için WhatsApp profilinizden kullanıcı adı oluşturabilirsiniz.",
      pickMessage: "Bir mesaj seçin veya kendi mesajınızı yazın.", empty: "Lütfen önce bir mesaj yazın.",
      fallbackTitle: "WhatsApp açılmadı mı?", copyUser: "Kullanıcı adını kopyala", copyMsg: "Mesajı kopyala", retry: "Tekrar dene",
      noLinkTitle: "Kullanıcı adını WhatsApp'ta arayın",
      noLinkBody: "WhatsApp'ı açın, yeni sohbet başlatın, bu kullanıcı adını arayın ve mesajınızı yapıştırın.",
      noLinkCopied: "Mesajınız kopyalandı. WhatsApp'ı açıp yukarıdaki kullanıcı adını aratın ve yapıştırın.",
      ownerLogin: "QR'ın sahibi misiniz? Yeniden açmak için giriş yapın.",
      copiedNotice: "Mesaj panonuza kopyalandı.", copyFailedNotice: "Otomatik kopyalanamadı. Aşağıdaki “Mesajı kopyala” butonuna dokunun.",
      hintChat: "Sohbet, mesajınız yazılı olarak açılıyor. WhatsApp'ta Gönder'e basın.",
      hintUserWait: "{user} ile sohbet açılıyor… mesajınızı yapıştırıp Gönder'e basın.",
      hintUserOk: "Mesaj kopyalandı. {user} ile sohbet açılıyor: mesajı yapıştırıp Gönder'e basın.",
      hintUserFail: "Aşağıdaki “Mesajı kopyala” düğmesine dokunun, sonra {user} ile sohbete yapıştırıp Gönder'e basın.",
      openHome: "WhatsApp ana ekranını aç",
      hintAppWait: "WhatsApp açılıyor… ardından {user} kullanıcısını aratıp mesajınızı yapıştırın.",
      hintAppOk: "Mesaj kopyalandı. WhatsApp'ta {user} kullanıcısını aratıp mesajı yapıştırın.",
      hintAppFail: "Aşağıdaki “Mesajı kopyala” düğmesine dokunun, sonra WhatsApp'ta {user} kullanıcısını aratıp yapıştırın.",
      sentinel: "Teslimatı doğrulayamayız. Mesajın devamını WhatsApp yönetir.",
      inactiveTitle: "Bu QR şu anda pasif", inactiveBody: "Sahibi bu kod üzerinden iletişimi durdurdu. Lütfen daha sonra tekrar deneyin.",
      suspendedTitle: "Bu QR kullanılamıyor", suspendedBody: "Bu kod üzerinden iletişim askıya alındı.",
      notFoundTitle: "QR kod bulunamadı", notFoundBody: "Bu bağlantı hiçbir kodla eşleşmiyor. QR'ın tamamını taradığınızdan emin olun.",
      unclaimedTitle: "Bu QR henüz etkinleştirilmemiş", unclaimedBody: "Bu koda henüz bir WhatsApp kullanıcı adı bağlanmamış. Etiket sizinse kullanmaya başlamak için aktifleştirin.", activate: "QR'ı Aktifleştir",
      errorTitle: "Sayfa yüklenemedi", errorBody: "Bağlantınızı kontrol edip tekrar deneyin.", reload: "Yenile",
      copied: "Kopyalandı", report: "Kötüye kullanımı bildir", independent: "Bağımsız hizmettir, WhatsApp veya Meta ile bağlantılı değildir.",
    },
  },
};
