# QRwith – smart QR vehicle contact platform

A QR tag for a windshield. Anyone who scans it can message the owner on WhatsApp **without the owner's phone number ever being collected or shown**. Next.js (App Router) + TypeScript + Tailwind + Firebase Auth + Firestore. No paid APIs, no backend server, no WhatsApp Business API.

## 1. Run locally (Windows PowerShell)

```powershell
npm install
Copy-Item .env.local.example .env.local   # then fill in the Firebase values
npm run dev                                # http://localhost:3000
```

Other scripts: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## 2. Firebase setup

1. <https://console.firebase.google.com> > **Add project** (Analytics not needed).
2. **Project settings > Your apps > Web (`</>`)** > register an app. Copy the config values into `.env.local`.
3. **Build > Authentication > Get started > Sign-in method > Email/Password > Enable.**
4. **Build > Firestore Database > Create database** (production mode, pick a region).
5. Deploy the security rules (choose one):
   - Console: Firestore > **Rules** tab, paste the content of `firestore.rules`, **Publish**.
   - CLI: `npm i -g firebase-tools`, `firebase login`, copy `.firebaserc.example` to `.firebaserc` with your project id, then `firebase deploy --only firestore`.
6. **Authentication > Settings > Authorized domains**: add your production domain (localhost is there by default).

## 3. Create the first administrator (no default password exists)

1. Run the app, open `/login`, **Create account** with your own email and password.
2. Firebase console > **Authentication > Users**: copy your account's **User UID**.
3. Firestore > **Start collection** `admins` > Document ID = your UID > add one field, e.g. `createdAt` (timestamp). Clients can never write this collection; only the console can.
4. Reload the app. An **Admin** link appears in the dashboard sidebar, or go to `/admin`.

### Making someone else an administrator (and removing them)

An admin is simply a Firestore document `admins/<that person's UID>`. The app can never write this collection, only you can, in the console.
1. The person creates an account on the site with e-mail + password (`/login` > Create account). Google sign-in is not used: for a Google address they sign up with that Gmail address and a password.
2. Firebase console > **Authentication > Users**: find their e-mail, copy the **User UID**.
3. Firebase console > **Firestore Database > Data** > open the `admins` collection (or **Start collection** `admins` the first time) > **Add document** > **Document ID** = the UID (paste it, do not auto-generate) > add one field, e.g. `createdAt` (timestamp) > Save.
4. The person signs out and back in (or reloads). The **Admin** button appears: in the sidebar on a computer, on the bottom bar on a phone; or open `/admin`.
- **Remove an admin:** delete their `admins/<UID>` document. Their normal account stays.
- Admins can see and change every QR and see activation codes: give it only to people you fully trust, and ask them to turn on 2-step verification for their e-mail.

## 4. Generate QR inventory

`/admin/inventory` > generate 1, 10, 50 or 100 QR codes. Then:

- **Download activation codes (CSV)** immediately. Codes are verified through SHA-256 hashes; since r6 a readable copy is also kept in the admin-only `adminCodes` collection (see 4g). Put each code on an insert inside the product box.
- **Print QR sheet**: QR + short token only, no codes, no private data.
- Lost or leaked insert? **Revoke code** on an unclaimed QR issues a replacement.

## 4b. Sticker printing, PDF and Excel exports

- After generating a batch, a dialog offers: **sticker PDF** (A4, 3 x 3 stickers per page, 12 pages for 100 QRs), **Print stickers**, and the **activation codes** as `.xlsx` (and CSV).
- Each sticker is 60 x 88 mm: dark green QRwith card with logo and square QR, a dashed perforation line, and a tear-off strip with the code as `XXXX XXXX XXXX XXXX` and the note "Bu kısmı aktif ettikten sonra koparıp atınız".
- The code is on the sticker, so anyone holding an untorn sticker can activate it. Keep printed stock private. Codes exist in readable form **only** on that dialog; later reprints from the table are QR-only.
- Excel: use the `.xlsx` files, they always open in separate columns. The CSV (UTF-8 BOM, `;`, `sep=;` first line) is a fallback: Excel honours it, but LibreOffice/Google Sheets may need you to pick the separator.
- Columns: `token, activation_code, status, url, batch, created, activated`.
- **Revoke code** (admin table, unclaimed QRs): flags the code `revoked`; activation then says it was revoked. **Issue new code** creates a replacement. **Republish `firestore.rules`** after updating (revoked flag, admin updates, signed-in `get` of a code you already know).

## 4e. Admin inventory (cards, search, details, deletion)

- **Cards** (PNG / PDF / Print sheet) always have the dashed tear-off strip: "AKTİVASYON KODU", the code as `XXXX XXXX XXXX XXXX`, and "Bu kısmı aktif ettikten sonra koparıp atınız". The logo sits on a white tile on the dark green body; the serial is printed as one block, `#UNYCSBAQPL94`.
- **Why "Print sheet" / "QR sheet PDF" issue new codes:** activation codes exist in readable form only at the moment they are created (they are stored as hashes). To print a card with a real code for an existing unclaimed QR, the admin confirms and the QR gets a NEW code; the old one is revoked. Only unclaimed QRs can carry a tear-off code; activated ones are skipped. After a run the selection is cleared and the new codes are shown on screen (up to 5) and offered as Excel/CSV.
- A card for an activated QR (download from *Details / Edit*) shows the strip with a masked `•••• •••• •••• ••••`, never a made-up code.
- **Search** accepts `#UNYCSBAQPL94`, `UNYCSBAQPL94`, lower case, or part of the serial.
- **Details / Edit**: linked user (email/UID from `users`), WhatsApp username and link (editable), status (`unclaimed`, `active`, `deactivated`, `suspended`, derived `code_revoked`), dates, private admin note (collection `adminNotes`, admin-only), *Remove user & reset to unclaimed* (erases owner + WhatsApp data, issues a new code) and delete.
- **Deleting** a QR removes its public profile, admin note and every activation/transfer code. *Delete selected* needs a tick (plus typing `DELETE` if any selected QR already belongs to a customer); *Delete all QR codes* needs both and deletes every QR, not only the 300 on screen. Deleted cards show "QR code not found". This cannot be undone.

## 4f. Release r5 notes

- **Unclaimed QR**: `/q/<token>` stays on an information screen with an **QR'ı Aktifleştir / Activate QR** button. Nothing jumps automatically; account creation / login / code entry start only after the click.
- **WhatsApp'ı Aç**: SUPERSEDED in r6, see 4g (the username URL always wins, one button, no fallback box). **The username URL format was supplied by the product owner and is not verified on real devices.**
- **Admin inventory**: running number *No.* (1 = oldest) beside the `#serial`; PDF / print take a **start no.** and an optional **end no.** (empty = to the last); delete dialogs offer *Keep my own active QRs and QRs I marked as protected*; the detail dialog shows a newly issued code with a Copy button; **Check Firestore rules** diagnoses permission errors. See `docs/DEPLOY_NOTES.md` for publishing `firestore.rules`.

## 4g. Release r6 notes

- **WhatsApp'ı Aç** always opens the owner's username chat: `https://api.whatsapp.com/send/?text&username=<user>&type=username&app_absent=0` (username without `@`, lower case; `text` stays empty like the reference link, the message is copied to the clipboard in the same tap). The owner's optional `wa.me` link no longer takes priority (a `wa.me/<username>` link opened the visitor's own WhatsApp home); it is only a fallback when no valid username exists. The link field was removed from the activation and settings forms. All URL logic: `src/lib/whatsapp-service.ts` (`INCLUDE_TEXT_IN_USERNAME_LINK` stays `false` until tested on phones).
- **iPhone vs Android.** Verified by the product owner: `https://api.whatsapp.com/send/?text&username=…&type=username&app_absent=0` opens the exact chat on Android and desktop, but on an iPhone the app opened on its home screen. iPhone therefore uses `https://wa.me/<username>` (the username link format WhatsApp documents); Android / desktop keep the api URL. `?wa=api|wame|scheme` on `/q/<token>` forces a style for testing. Not verified on an iPhone by me.
- **The green button is a real link** (`<a href="https://api.whatsapp.com/send/?text&username=…&type=username&app_absent=0">`), so the tap itself navigates exactly like tapping that link anywhere on the phone (no script-driven navigation, no delay). Its tap handler only copies the message. Desktop opens it in a new tab. Only when there is no username at all, a button opens the WhatsApp home screen instead.
- **One button.** The "WhatsApp açılmadı mı? / Tekrar dene / WhatsApp ana ekranını aç" box is gone. The visitor bar has only *Mesajı kopyala*, the green *WhatsApp'ı Aç* and the short "✓ Mesaj panonuza kopyalandı." notice.
- **Activation crash.** Chrome's automatic translation (the page was declared `lang="en"` while showing Turkish) rewrote the page text ("Ad" became "Reklam", "Hesap oluştur" became "Hesap") and its DOM edits made React throw when a button switched to its loading state. Fixes: `translate="no"` + `notranslate` meta (the app has its own EN/TR switch), button labels live in their own element, `src/app/error.tsx` + `global-error.tsx` show a reload card instead of a white screen, and after activating (or reloading) the owner sees "QR'ınız hazır/aktif" instead of "zaten aktif".
- **Turkish copy** reviewed for the activation flow ("Ad Soyad", "Hesap Oluştur", "QR'ınızı Aktifleştirin", …).
- **Admin activation code.** Collection `adminCodes/{token}` = `{ code, hash, updatedAt, updatedBy }`, readable/writable only under `isAdmin()`. Written whenever a code is created (batch generation, new code, reissue for printing, reset to unclaimed), removed when a code is revoked without replacement or the QR is deleted. *Details / Edit* shows it as `XXXX - XXXX - XXXX - XXXX` with a Copy button. QRs created before r6 have no readable copy: issue a new code once. **Republish `firestore.rules`** (line 3 must read `r6-admin-codes`) and press *Check Firestore rules*.

## 4h. Release r7 notes

- **Card (preview, PNG, PDF, print):** the activation code is printed in the strip whenever a readable copy exists, also for activated QRs (admin only; the strip is masked only for old QRs that have no copy). New layout, same 60 x 88 mm size: logo + name centred at the top, caption "Ulaşmak için kodu tarayın", a much larger QR card (46 mm wide, QR modules about 30% bigger), serial, tear-off strip.
- **Brand:** the site, cards, Excel sheet and file names are called **QRwith**. The logo sits on a white tile; the line under the message box is gone (site header, favicon, apple icon, `public/logo.svg`, `public/icon-512.png`, cards). Internal keys keep their old names on purpose (`qride-lang`, `qride-draft-*`, the activation-code hash salt) so nobody loses their language setting and no existing code stops working.
- **Print sheet** (one button; "QR sheet PDF" and "CSV" are removed): choose a number range or the selected rows, then **Not activated only** (default), **Activated only** or **All**, then **Print** or **Download PDF**. There is no confirmation tick. QRs with a readable code are printed with their existing code and nothing is changed. Only not-activated QRs that have no usable copy (created before r6) get a new code (old one revoked), and the dialog says how many. Inventory Excel now fills the `activation_code` column for every QR that has a readable copy.

## 4i. Release r8 notes

- **Legal texts.** The full Turkish *KVKK Aydınlatma Metni* and *Gizlilik Politikası* live in `src/config/legal.ts` and are shown on `/kvkk` and `/gizlilik` (linked from every footer). `/privacy` redirects to `/gizlilik`. `/terms` is still the short English template. Edit the texts only in `src/config/legal.ts`; get them reviewed by a lawyer and keep them in line with what the app really stores (see the note about `adminCodes` below).
- **Consent checkbox.** The create-account form (the activation step with Name / Email / Password, and the "Create account" tab on `/login`) has a mandatory checkbox: "Aydınlatma Metni ve Gizlilik Politikası’nı okudum, kabul ediyorum." Both names open the full text in a viewer without leaving the form (reading does not tick the box). Submission is blocked until it is ticked. Log in and the visitor pages have no checkbox. The moment is stored as `acceptedPoliciesAt` on `users/{uid}` (a second, best-effort write, so sign-up works even before the new rules are published).
- **Rules r8-policies:** `users/{uid}` may get `acceptedPoliciesAt` once, equal to the server time, written by its owner. **Republish `firestore.rules`** so the timestamp is actually stored.
- **Dashboard in two languages.** EN / TR switch in the dashboard sidebar and mobile header (same stored choice as the rest of the site). Texts: `src/config/dashboard-i18n.ts`. The Help page no longer tells owners to paste a wa.me link.
- **Documentation gap to fix in the legal text:** since r6 a readable copy of each activation code is kept in the admin-only `adminCodes` collection; the KVKK text still says only hashes are kept. Ask your lawyer to add one sentence.

## 4j. Release r9 notes

- **Everything switches language with the EN / TR pill**: footer (links, disclaimer, copyright), `/terms`, `/contact`, `/report`, and the written legal texts. `/kvkk` and `/gizlilik` show the Turkish originals or the English translations (`KVKK_EN`, `GIZLILIK_EN` in `src/config/legal.ts`; keep both languages in step when you edit). The consent checkbox viewer opens the text in the current language; link names: *Aydınlatma Metni / Gizlilik Politikası* (TR) and *KVKK Privacy Notice / Privacy Policy* (EN). Document pages now have the language switch in their header.
- **One look for switches** (`src/components/ui/segmented.tsx`): rounded pill, the chosen option on a raised white pill with a small green mark. Used by the language switch (every page and the dashboard), the Create account / Log in tabs, and the admin Print sheet dialog (Number range / Selected and Not activated / Activated / All).
- **Footer credit:** "Developed by @FurkanUzunabdullah" under the copyright line.

## 4k. Release r10 notes (inputs and the phone keyboard)

- **No second green box.** The global rule `:focus-visible { outline: 2px solid green }` was drawn on the `<input>` inside the field's rounded wrapper (on iOS Safari it also applies to text fields), on top of the wrapper's own halo ring: that was the square box inside the rounded one. Now (`globals.css`, `@layer base`) text fields (`input`, `textarea`, `select`, not checkboxes) get no outline, and every field highlights with one thing only: its own border turns green. No ring anywhere on text fields. Buttons, links and checkboxes keep their keyboard focus ring.
- **Keyboard: no script, no moving page (r11).** r10 measured the on-screen keyboard (visual viewport) and resized the page while iOS was still animating it, so the screen jumped and froze while typing. That code is gone, and a test (`src/tests/inputs.test.tsx`, "typing never moves the page") fails if anything like it comes back: no `visualViewport`, no `scrollIntoView`, no keyboard-height CSS variable, no dynamic body padding, no `dvh`. Instead everything is static: full-height pages use `svh` (does not change when browser toolbars slide), the login and activation pages are not re-centred vertically on phones and keep a fixed `40svh` of room below the form so the checkbox and button can be scrolled above the keyboard.
- **Field attributes.** Fields are 16 px (no iOS zoom). E-mail: `type=email`, `autocomplete=email`, no auto-capitalise / auto-correct; passwords: `new-password` when creating an account, `current-password` when logging in; name: `autocomplete=name`; username / codes: no autofill, auto-correct or capitals; keyboard "next / go" keys on the account form. Defaults per type live in `Input` (`src/components/ui/index.tsx`).

## 4l. Release r12 notes

- **Admin on a phone.** The dashboard's bottom bar has an *Admin / Yönetim* entry for admins (6 items instead of 5). The admin header wraps on small screens. The inventory shows each QR as a **card** on phones (number, serial, status, dates, every action as a button, a checkbox to select, "Select all shown") and keeps the table on wider screens (`src/hooks/use-media.ts`, breakpoint 767 px). Print sheet, Details / Edit, delete etc. work the same from the cards.

## 4m. Release r13 notes (phones: save / print, tear-off line)

- **Tear-off line lower.** The dashed line is now at 69.5 mm (it was 66 mm), well below the `#serial`, so tearing the strip off never damages it. The sticker is still 60 x 88 mm; the strip is 18.5 mm high and its three lines were re-spaced.
- **Saving and printing from a phone** (`src/lib/save-file.ts`). On iPhone and Android a download link gave only a confusing "Do you want to download?" box and a `data:` page. Now: *Download card PNG* and the new *Print card* button (Details / Edit) open the **system share sheet** straight from the tap (Save Image, Print, Save to Files, AirDrop); computers still download / open the browser print dialog. The dashboard's PNG button does the same.
- **Print sheet on a phone.** Phones cannot open the browser print dialog after the cards were rendered (the tap is gone), so *Print* and *Download PDF* build the PDF and show a **"Your file is ready"** dialog whose buttons are fresh taps: *Share / Print / Save* (share sheet), *Open PDF* (the phone's viewer, which has Share and Print) and *Download*. Inventory Excel uses the same dialog on phones. Computers are unchanged.

## 4n. Release r17 notes (46 x 68 mm card, 16 per A4 sheet, no pink lines)

- **Card is 46 x 68 mm** (was 60 x 92): the dark QR piece is 55.5 mm, the tear-off strip only **12.5 mm** (it is thrown away after activation). The QR white card is 37.9 mm, so it sits about 4 mm from the frame's edges. Two rounded pieces (3 mm corners) touch along the dashed tear line, as in the mock-up. All measurements are in `src/lib/sticker-layout.ts`; the PNG card, the PDF and the browser print all read them.
- **Download PDF = print-shop file, pure vector, A4 sheets of 4 x 4 = 16 cards** (phone: the "Your file is ready" box). `src/lib/sticker-vector.ts` + `src/lib/pdf-vector.ts` write the PDF themselves: QR code as a real path, logo from its SVG paths, every letter converted to outlines (Geist fonts in `public/fonts`, OFL licence included), nothing is a PNG / JPEG. Cards are centred with 4 mm gaps between columns and rows (for cutting) and margins of 7 mm left/right and 6.5 mm top/bottom (all above 6.35 mm, the margin even office printers can print inside). Every piece has 1.5 mm bleed, which leaves 1 mm of clear paper between neighbours. RGB colours. If the print shop wants wider gaps, make the card slightly smaller in `sticker-layout.ts`.
- **No pink lines on phones.** The optional die-cut layer (spot colour CutContour) was drawn by phone PDF viewers because they ignore layer settings. It is now OFF by default and the PDF contains no layer at all. If the print shop wants a cut path for its plotter, `buildVectorSheetPdf(items, { cutLine: true })` adds it (ask for it).
- **Print (own printer)** prints the same 4 x 4 layout from PNG cards (`@page` margin 0; a test keeps the CSS numbers equal to the PDF's).
- Checked on the real output: opens without repair, no images, no fonts, no layers, no extractable text, all 18 QR codes of a 2-page test file decode at 600 dpi.
- After updating run `npm install` and **delete the old file `src/lib/sticker-pdf.ts`** if it is still in your folder.

## 4d. One QR, two behaviours (how it is wired)

The sticker always encodes the same address, `https://<your-domain>/q/<token>`. The page reads the public status from Firestore:

| Status | What a scan does |
|---|---|
| `unclaimed` | info screen with an **Activate QR** button; the button opens `/activate/<token>` (any `?code=`/`#code=` is carried over): create account or log in, 4-4-4-4 code, WhatsApp username |
| `active` | the visitor screen: username, messages, **WhatsApp'ı Aç**. No login, no activation prompt, only the public document is read |
| `inactive` | polite inactive page with an owner log-in link |
| `suspended` / unknown | unavailable / not found |

`/activate/<token>` of an already active QR shows "already active" with a link to `/q/<token>`; the transfer form appears only after "I received a transfer code" (or when the link carries `?code=`). Tokens are accepted in lower case too. The admin inventory page shows the address every QR will contain and warns loudly if it is `localhost` or not https: **set `NEXT_PUBLIC_SITE_URL` to your real https domain and rebuild before generating or printing.**

## 4c. Customer flow

1. Landing primary button **QR'ı Aktive Et** opens `/activate`: the buyer types the 12-character QR ID printed under the QR (or pastes the link) and continues. Scanning the sticker with the camera skips this step.
2. `/activate/<token>` shows **QR'ımı Tanımla**: create an account or log in **on the same page**, type or pre-fill the code (`?code=` or `#code=`, removed from the address bar after reading), enter the WhatsApp username (and optionally the WhatsApp-generated link), and get "QR'ınız hazır, güvenle kullanabilirsiniz" with Preview and Dashboard buttons.
3. Anyone else scanning gets `/q/<token>` with no login: username, preset messages, custom message with a character counter, and the **WhatsApp'ı Aç** button.

## 5. How it works

| Step | What happens |
|---|---|
| Admin generates a QR | `qrCodes/{token}` (private), `publicQr/{token}` (status `unclaimed`), `activationCodes/{sha256(code)}` |
| Owner scans, signs in, enters the code and username at `/activate/{token}` | One atomic batch: sets owner, marks code used, writes public profile. Rules verify the code server-side. |
| Visitor scans `/q/{token}` | Reads only `publicQr/{token}` (get by token, no listing) |
| Owner changes username | Updates `publicQr` only. The token and printed QR never change. |
| Transfer | Owner creates a one-time transfer code (7 days). New owner enters it at `/activate/{token}`. Old username, link and profile are overwritten. |

Tokens: 12 chars from a 32-symbol alphabet using `crypto.getRandomValues` (about 60 bits). Codes: 16 chars (about 80 bits).

Collections: `qrCodes`, `publicQr`, `activationCodes`, `users`, `admins`, `auditLogs`. (Admin authorization uses `admins` instead of an `adminSettings` collection.)

## 6. WhatsApp integration: read this

All URL logic is in `src/lib/whatsapp-service.ts`.

- `https://wa.me/<phone>?text=` is officially documented but needs a phone number, which this product never stores. It is **not** used.
- Username links `https://wa.me/<username>`: several third-party sites say WhatsApp documents this, but I could not find it on WhatsApp's own click-to-chat page, and one developer report (months old) found it did not resolve. **Unverified, so it is off by default.**
- **WhatsApp'ı Aç** (all in `src/lib/whatsapp-launch.ts` + `whatsapp-service.ts`), in this order inside the tap:
  1. The message is copied to the clipboard (Clipboard API, `execCommand` fallback) and the visitor is told whether it worked.
  2. WhatsApp is launched:
     - owner has a valid `wa.me` link: that link with `?text=` (desktop: new tab);
     - username only: iOS `whatsapp://`, Android a Chrome `intent://` URL with a whatsapp.com fallback, desktop WhatsApp Web in a new tab. **These only launch WhatsApp, not the username's chat**: there is no verified deep link for that, so the visitor searches the username and pastes.
     - experimental `wa.me/<username>` stays off unless `NEXT_PUBLIC_ENABLE_EXPERIMENTAL_USERNAME_LINK=true`.
  3. "Copy username", "Copy message", "Try again" and "Open WhatsApp Web" stay available.
  iOS Safari may show an "invalid address" alert when WhatsApp is not installed; that behavior has not been tested here.
- The app never claims delivery. Visitors press Send themselves.
- Username rules (3–35 chars, starts with a letter, letters/digits/`_`/`.`, no `..`, no domain-like names) come from third-party summaries. Check WhatsApp's Help Center and edit `validateUsername` if they differ.

Follow `docs/DEVICE_TESTING.md` on real phones before turning the experimental flag on.

## 7. Deploy

Dynamic routes (`/q/[token]`, `/activate/[token]`) need a Next.js runtime, so a static Firebase Hosting export will not work. Use **Vercel** (add the same env vars, set `NEXT_PUBLIC_SITE_URL` to your real domain) or **Firebase App Hosting**. Set `NEXT_PUBLIC_SITE_URL` **before printing QR codes**: it is embedded in every QR.

## 8a. Branding

The logo (scan frame + chat bubble) lives in one place, `src/config/logo.ts`, and is drawn from that data by the header logo (`components/layout/logo.tsx`), the stickers (`lib/sticker.ts`) and the generated icons (`src/app/icon.svg`, `favicon.ico`, `apple-icon.png`, `public/logo.svg`, `public/icon-512.png`). To change it, edit that file and re-generate the icon files. The Next.js "N" dev badge is switched off in `next.config.ts` (`devIndicators: false`).

## 8. Customize

- Brand name, contact email, preset messages: `src/config/site.ts`
- English/Turkish copy: `src/config/i18n.ts`
- Colors: `tailwind.config.ts`
- Replace placeholder legal text in `/privacy` and `/terms` with lawyer-reviewed versions.

## 9. Status

Verified in this build: TypeScript strict (0 errors), ESLint (0 warnings), production build, 244 automated tests (tokens, hashing, validation, link building, public page and activation page rendering with mocked Firestore, CSV/XLSX content, PDF layout), real-Chromium smoke tests at iPhone size, and a real render of the 100-sticker PDF (12 pages, QR decoded back to its URL).

**Not verified:** Firestore rules were written carefully but not run against the Firebase emulator. Test them (`firebase emulators:start`) before launch, especially activation, transfer and admin flows. The full flow was not run against a live Firebase project. WhatsApp behavior on iPhone and Android is untested (see below).
