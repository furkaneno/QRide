/** English / Turkish texts of the owner dashboard (shell, overview, QR, settings, account, help). */
const en = {
  nav: { overview: "Overview", myQr: "My QR Code", settings: "QR Settings", account: "Account", help: "Help & Support", admin: "Admin", logout: "Logout" },
  navShort: { overview: "Overview", myQr: "My QR", settings: "Settings", account: "Account", help: "Help", admin: "Admin" },
  qrPicker: "QR:",
  empty: { title: "No QR activated yet", body: "Scan the QR on your tag and enter the activation code from the insert in the box to connect it to your account.", action: "How activation works" },
  overview: { hello: "Hello", sub: "Here is the status of your vehicle QR.", change: "Change your username or start a transfer when you sell your vehicle.", downloads: "Downloads", settings: "QR settings" },
  myQr: { title: "My QR Code", note: "Print the PNG or SVG at least 3 cm wide, on a light background. The QR never contains your username, so changing it later doesn't affect the printed code." },
  card: { title: "My Vehicle QR", link: "QR link", activated: "Activated", suspended: "This QR was suspended by an administrator. Contact support to restore it.", copyLink: "Copy link", preview: "Preview", deactivate: "Deactivate QR", reactivate: "Reactivate QR", deactivated: "QR deactivated", reactivated: "QR reactivated", status: { active: "Active", inactive: "Inactive", suspended: "Suspended", unclaimed: "Unclaimed" } },
  settings: { title: "QR Settings", save: "Save changes", saved: "Saved. Your printed QR still works." },
  transfer: {
    title: "Sell or transfer your vehicle", body: "The tag stays with the vehicle. Create a one-time transfer code for the new owner. When they claim it, your username, link and profile are erased and the QR switches to them.",
    pending: "Transfer pending. Waiting for the new owner.", cancel: "Cancel transfer", cancelled: "Transfer cancelled", start: "Start transfer",
    confirmTitle: "Confirm transfer", giveTitle: "Give this code to the new owner",
    confirmBody: (days: number) => `You confirm that you are handing this QR to a new owner. Your details will be removed once they claim it. Valid for ${days} days.`,
    notNow: "Not now", confirm: "Confirm and create code",
    shown: (date: string) => `Shown only once. The new owner opens the QR link below, signs in and enters this code. Expires ${date}.`,
    copyCode: "Copy code", copyLink: "Copy link",
  },
  account: { title: "Account", name: "Name", notSet: "Not set", email: "Email (used only to sign in)", reset: "Send password reset email", resetSent: "Password reset email sent", note: "We don't store phone numbers, WhatsApp passwords or messages." },
  help: {
    title: "Help & Support",
    items: [
      ["How do I activate my QR?", "Scan the QR on your tag, create an account or sign in, then enter the activation code from the insert in the box and your WhatsApp username."],
      ["Visitors can't open my WhatsApp chat", "Check that the username in QR Settings is exactly your WhatsApp username, that you have turned off the username key (if you set one) and that WhatsApp is up to date on your phone. Visitors’ WhatsApp must be up to date too."],
      ["Someone is misusing my QR", "Deactivate it from the dashboard, or report abuse so an administrator can suspend it."],
      ["I'm selling my vehicle", "Use Sell or transfer in QR Settings to hand the tag to the next owner. Your data is erased when they claim it."],
    ] as [string, string][],
    stuck: "Still stuck?", contact: "Contact us",
  },
};

const tr: typeof en = {
  nav: { overview: "Genel Bakış", myQr: "QR Kodum", settings: "QR Ayarları", account: "Hesap", help: "Yardım ve Destek", admin: "Yönetim", logout: "Çıkış Yap" },
  navShort: { overview: "Genel", myQr: "QR’ım", settings: "Ayarlar", account: "Hesap", help: "Yardım", admin: "Yönetim" },
  qrPicker: "QR:",
  empty: { title: "Henüz aktifleştirilmiş QR yok", body: "Etiketinizdeki QR’ı taratın ve kutudaki karttan aldığınız aktivasyon kodunu girerek hesabınıza bağlayın.", action: "Aktivasyon nasıl yapılır?" },
  overview: { hello: "Merhaba", sub: "Araç QR’ınızın durumu burada.", change: "Kullanıcı adınızı değiştirin veya aracınızı satarken devir başlatın.", downloads: "İndirmeler", settings: "QR ayarları" },
  myQr: { title: "QR Kodum", note: "PNG veya SVG dosyasını en az 3 cm genişliğinde, açık renkli bir zemin üzerine basın. QR kodu kullanıcı adınızı içermez; bu yüzden sonradan değiştirseniz de basılı kod çalışmaya devam eder." },
  card: { title: "Araç QR’ım", link: "QR bağlantısı", activated: "Aktifleştirme tarihi", suspended: "Bu QR bir yönetici tarafından askıya alındı. Yeniden açtırmak için destekle iletişime geçin.", copyLink: "Bağlantıyı kopyala", preview: "Önizle", deactivate: "QR’ı devre dışı bırak", reactivate: "QR’ı yeniden aktifleştir", deactivated: "QR devre dışı bırakıldı", reactivated: "QR yeniden aktifleştirildi", status: { active: "Aktif", inactive: "Pasif", suspended: "Askıda", unclaimed: "Aktifleştirilmemiş" } },
  settings: { title: "QR Ayarları", save: "Değişiklikleri kaydet", saved: "Kaydedildi. Basılı QR’ınız çalışmaya devam ediyor." },
  transfer: {
    title: "Aracı sat veya devret", body: "Etiket araçla birlikte kalır. Yeni sahip için tek kullanımlık bir devir kodu oluşturun. Yeni sahip kodu kullandığında kullanıcı adınız, bağlantınız ve profiliniz silinir, QR ona geçer.",
    pending: "Devir bekliyor. Yeni sahibin kodu girmesi bekleniyor.", cancel: "Devri iptal et", cancelled: "Devir iptal edildi", start: "Devri başlat",
    confirmTitle: "Devri onaylayın", giveTitle: "Bu kodu yeni sahibe verin",
    confirmBody: (days: number) => `Bu QR’ı yeni bir sahibe devrettiğinizi onaylıyorsunuz. Yeni sahip kodu kullandığında bilgileriniz silinir. ${days} gün geçerlidir.`,
    notNow: "Şimdi değil", confirm: "Onayla ve kod oluştur",
    shown: (date: string) => `Yalnızca bir kez gösterilir. Yeni sahip aşağıdaki bağlantıyı açar, giriş yapar ve bu kodu girer. Son geçerlilik: ${date}.`,
    copyCode: "Kodu kopyala", copyLink: "Bağlantıyı kopyala",
  },
  account: { title: "Hesap", name: "Ad Soyad", notSet: "Ayarlanmamış", email: "E-posta (yalnızca giriş için kullanılır)", reset: "Şifre sıfırlama e-postası gönder", resetSent: "Şifre sıfırlama e-postası gönderildi", note: "Telefon numaralarını, WhatsApp şifrelerini veya mesajları saklamayız." },
  help: {
    title: "Yardım ve Destek",
    items: [
      ["QR’ımı nasıl aktifleştiririm?", "Etiketinizdeki QR’ı taratın, hesap oluşturun veya giriş yapın; ardından kutudaki karttan aldığınız aktivasyon kodunu ve WhatsApp kullanıcı adınızı girin."],
      ["Ziyaretçiler WhatsApp sohbetimi açamıyor", "QR Ayarları’ndaki kullanıcı adının WhatsApp kullanıcı adınızla birebir aynı olduğunu, (varsa) kullanıcı adı anahtarını kapattığınızı ve telefonunuzdaki WhatsApp’ın güncel olduğunu kontrol edin. Ziyaretçinin WhatsApp’ı da güncel olmalıdır."],
      ["Biri QR’ımı kötüye kullanıyor", "Panelden devre dışı bırakın ya da bir yöneticinin askıya alabilmesi için kötüye kullanımı bildirin."],
      ["Aracımı satıyorum", "Etiketi bir sonraki sahibe vermek için QR Ayarları’ndaki “Aracı sat veya devret” bölümünü kullanın. Yeni sahip kodu kullandığında verileriniz silinir."],
    ] as [string, string][],
    stuck: "Hâlâ çözemediniz mi?", contact: "Bize ulaşın",
  },
};

export const DASH = { en, tr } as const;
export type DashText = typeof en;
