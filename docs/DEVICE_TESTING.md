# Manual device testing checklist

Do not enable `NEXT_PUBLIC_ENABLE_EXPERIMENTAL_USERNAME_LINK` or call the WhatsApp integration "working" until every box passes on real devices.

Run each on **iPhone (Safari)** and **Android (Chrome)**:

- [ ] Scan a printed QR: public page opens fast, no horizontal scroll, safe areas correct
- [ ] Turkish characters and emoji in a custom message arrive intact
- [ ] Owner with WhatsApp-generated link: WhatsApp opens the right chat with the message prefilled
- [ ] Owner with username only and experiment OFF: copy-username and copy-message fallback shown
- [ ] Experiment ON: does `wa.me/<username>?text=` open the chat? Is the text prefilled?
- [ ] Owner has a Username Key set: what does the visitor see? Does the flow still make sense?
- [ ] WhatsApp installed vs not installed: fallback card and retry button behave
- [ ] Browser Back from WhatsApp returns to the page with the selected message kept
- [ ] Inactive, suspended, unclaimed and unknown tokens show the right pages
- [ ] Activation on a phone: sign-up, code entry, success, preview
- [ ] Transfer: owner creates code, second account claims, old username is gone
- [ ] Admin: generate 10, download codes CSV, print sheet, deactivate, suspend, revoke code

## Added: ordering, activation and print
- [ ] Print the sticker PDF at 100% scale (no "fit to page"): sticker measures 60 mm wide
- [ ] Scan a printed sticker with iPhone camera and Android camera: opens /q/<token> with "QR'ımı Tanımla"
- [ ] Complete the activation on the phone: create account on the same page, code pre-filled from `?code=`, success message
- [ ] Open the activation .xlsx in Excel (Windows + Mac) and Excel on a phone: 7 separate columns
- [ ] Open the CSV in your Excel (Turkish and English UI): columns split, Turkish characters intact
- [ ] Revoke an unused code and confirm activation is refused

## Added: "WhatsApp'ı Aç" strategy (all unverified until you tick these)
- [ ] iPhone Safari, owner with wa.me link: chat opens with message filled; message also on clipboard
- [ ] iPhone Safari, username only: `whatsapp://` opens the WhatsApp app; paste works; WhatsApp NOT installed: what does Safari show?
- [ ] Android Chrome, username only: intent opens WhatsApp; not installed: lands on whatsapp.com
- [ ] Android with WhatsApp Business only (package differs): does the intent open it?
- [ ] In-app browsers (Instagram, Facebook, camera apps): do the schemes open?
- [ ] Desktop: WhatsApp Web opens in a new tab, popup not blocked
- [ ] Clipboard feedback: "Message copied" appears; on a device where copying fails, the amber notice appears
- [ ] Revoked code shows the explicit "revoked" message on /activate/<token>

## Added: ziyaretçi sayfası ve admin baskı
- [ ] iPhone Safari + Android Chrome: the bottom bar (Mesajı kopyala / WhatsApp'ı Aç) stays visible while the browser toolbar shows/hides and when scrolling
- [ ] "Kullanıcı adını kopyala" and "Mesajı kopyala" really put the text on the clipboard (paste into Notes / WhatsApp)
- [ ] After "WhatsApp'ı Aç" and coming back, the selected message is still selected
- [ ] Print a 9-card sheet from desktop Chrome at 100% scale: each card is 60 mm wide, the tear-off strip is on every card, nothing is cut at the page edge
- [ ] Print a sheet of 12 cards: second page has the remaining 3
- [ ] Scan a printed card with the phone camera: opens https://qride-live.vercel.app/q/<token>

## Added in r5
- [ ] iPhone Safari, username-only owner: "WhatsApp'ı Aç" opens WhatsApp on the OWNER's chat (not your own), the message is on the clipboard, paste works. If WhatsApp shows something else, change `usernameChatUrl()` in `src/lib/whatsapp-service.ts` only
- [ ] Android Chrome: same check; also with WhatsApp Business only installed
- [ ] When the chat does not open: "WhatsApp ana ekranını aç" opens the WhatsApp home screen and the instruction names the @username
- [ ] Coming back from WhatsApp the page, the selected message and the bottom bar are still there
- [ ] Scan an unactivated QR: it stays on the information screen until "QR'ı Aktifleştir" is tapped
- [ ] Admin: publish the rules, press "Check Firestore rules", delete one QR, delete a selection, "Delete all" with "keep my own" ticked

## Added in r6 (please tick on real phones)
- [ ] iPhone Safari + Android Chrome, active QR whose owner has a username: "WhatsApp'ı Aç" opens the OWNER's chat (not your own home screen); message is on the clipboard; paste works. Test an owner who ALSO has a wa.me link stored: same result
- [ ] After tapping, only "Mesajı kopyala", the green button and "✓ Mesaj panonuza kopyalandı." are visible: no "WhatsApp açılmadı mı?" box
- [ ] Turkish phone with Chrome: no "Translate this page?" bar; labels read "Ad Soyad", "Hesap Oluştur"
- [ ] Activation on a phone, step 1 -> 2 -> 3 completes without the white "client-side exception" screen; reloading afterwards shows "QR'ınız aktif", not "zaten aktif"
- [ ] Admin: Details / Edit on a NEW unclaimed QR shows `XXXX - XXXX - XXXX - XXXX` + Copy; the same code activates the QR
- [ ] Admin: delete one QR / selected / all still works (also removes its adminCodes copy)

## If "WhatsApp'ı Aç" still does not open the owner's chat (diagnosis, 2 minutes)
Send yourself these two links (Notes, Telegram, anything), open them on the VISITOR phone by tapping:
1. `https://api.whatsapp.com/send/?text&username=<owner username>&type=username&app_absent=0`  (what the button uses)
2. `https://wa.me/<owner username>`  (the form WhatsApp's help page documents)
- Opens the owner's chat: the page is fine, tell me which phone/browser fails.
- Opens WhatsApp home / "not found": the cause is outside the page. Check (a) the VISITOR's WhatsApp is up to date and has the username feature, (b) the OWNER's username is active and has NO username key (a key blocks first contact), (c) the username is typed exactly as in WhatsApp.

## iPhone opens WhatsApp but not the chat (Android works): link-style switch
Open the QR page with a test suffix and press the green button each time:
- `https://<your-domain>/q/<token>`             default (iPhone: wa.me/<username>; Android/desktop: api.whatsapp.com/send/?text&username=…&type=username&app_absent=0)
- `https://<your-domain>/q/<token>?wa=api`      api.whatsapp.com/send/?text&username=…&type=username&app_absent=0
- `https://<your-domain>/q/<token>?wa=wame`     https://wa.me/<username>
- `https://<your-domain>/q/<token>?wa=scheme`   whatsapp://send/?text&username=…&type=username&app_absent=0
Also check in the iPhone's own WhatsApp: New chat > search the owner's exact username. If it is not found, or asks for a username key, the problem is the owner's account setting, not the link.

## Added in r7 (tick on the real site)
- [ ] Details / Edit of a new QR: the card on the left shows the activation code in the strip; Download card PNG contains it
- [ ] Print sheet: no confirmation tick; Not activated only / Activated only / All work; Print and Download PDF both work; cards show the code
- [ ] The printed card: logo + QRwith centred on top, "Ulaşmak için kodu tarayın", big QR; scan it with the phone camera from 20 cm and from a printed sheet
- [ ] Site name, tab title and favicon say QRwith; logo has a white background and no line under the message box (hard-refresh once, favicons are cached)

## Added in r8
- [ ] Activation step 1: the box sits right above "Hesap Oluştur"; unticked => red message and nothing happens; tapping "Aydınlatma Metni" / "Gizlilik Politikası" opens the full text, "Kapat" returns to the form, the box stays unticked until you tick it
- [ ] /kvkk and /gizlilik open from the footer and read well on a phone
- [ ] Dashboard: EN / TR switch top right (phone) and bottom of the sidebar (computer); all five pages switch language

## Added in r9
- [ ] Language pill (EN | TR) looks the same everywhere: landing, activation, login, legal pages, dashboard; footer words change with it
- [ ] /kvkk and /gizlilik: switch EN <-> TR, the whole text changes; same in the checkbox viewer on the activation form
- [ ] Footer bottom shows "Developed by @FurkanUzunabdullah"
- [ ] Admin > Print sheet: the pills work (Number range / Selected, Not activated / Activated / All)

## Added in r10 (iPhone Safari + Android Chrome)
- [ ] Tap Ad Soyad / E-posta / Şifre / WhatsApp username / the visitor's message box: only the field's own border turns green, no square box inside it, no glow around it
- [ ] Typing in E-posta, tapping into Şifre, switching Hesap Oluştur / Giriş Yap with the keyboard up: the page does NOT jump, flash or freeze, the header stays where it is
- [ ] With the keyboard open you can scroll down to the checkbox and the "Hesap Oluştur" button (there is fixed room below the form)
- [ ] Mail field opens the e-mail keyboard (@ and .), no capital first letter; password suggestions ("Passwords") appear on the password field
- [ ] Admin: Print sheet dialog with the keyboard open still shows its buttons above the keyboard

## Added in r12
- [ ] Phone, signed in as admin: the dashboard bottom bar shows Admin / Yönetim; it opens /admin; the header (Overview / Inventory / My dashboard) fits without sideways scrolling
- [ ] Phone, /admin/inventory: QRs are cards; Details / Edit, Deactivate, Suspend, Revoke code, Print sheet, selecting + Delete selected all work
- [ ] A normal (non-admin) account never sees the Admin entry

## Added in r13 (iPhone + Android)
- [ ] Admin > Details / Edit > "Download card PNG": the share sheet opens at once; "Save Image" puts the card in Photos; the card shows the activation code in the strip
- [ ] "Print card": the share sheet opens; "Print" prints ONE card (60 x 88 mm)
- [ ] Print sheet > Print and > Download PDF: a "Your file is ready" box appears; "Share / Print / Save" opens the share sheet, "Open PDF" opens the PDF in the phone's viewer
- [ ] Printed or saved card: the dashed tear line is clearly below #serial, nothing is cut off

## Added in r15 (send the PDF to the print shop only after these)
- [ ] Print sheet > Download PDF (computer and phone): file `qrwith-vector-cards-...pdf`, A4 pages with 9 cards (3 x 3) and visible gaps; the last page may have fewer
- [ ] Open it in Acrobat / Preview: zoom 800 %, QR codes, logo and letters stay razor sharp; the pink thin outline is the die-cut layer (View > Show/Hide > Layers; it is not printed)
- [ ] Acrobat > Preflight / Output Preview (or ask the shop): no images, no fonts, spot colour CutContour present
- [ ] Print ONE page at 100 % ("actual size") and scan 3 printed QR codes with 2 phones; check the tear line and the notches look like the mock-up
- [ ] Print sheet > Print (own printer) gives the same 3 x 3 layout on A4
