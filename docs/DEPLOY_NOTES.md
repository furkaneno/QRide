# Deploy notes (release r8)

1. Deploy the website as usual.
2. **Republish `firestore.rules`** (Firebase console > Firestore > Rules > paste all > Publish). Line 3 must read `// RULES RELEASE: r8-policies`. New: the owner may write `acceptedPoliciesAt` once. Until you publish it, accounts are created normally but the consent time is not stored.
3. `/admin/inventory` > **Check Firestore rules** must still say OK.
4. Open `/kvkk`, `/gizlilik` and an activation link on your phone: tick the box, create an account, then look at Firestore > `users` > your user: `acceptedPoliciesAt` should be there.

---

# Deploy notes (release r6)

## r6: what to do
1. Deploy the website (Vercel) as usual. `NEXT_PUBLIC_SITE_URL` stays `https://qride-live.vercel.app`.
2. **Republish `firestore.rules`** (Firebase console > Firestore > Rules, paste everything, Publish). Line 3 must read `// RULES RELEASE: r6-admin-codes`. New: admin-only collection `adminCodes/{token}`. Without it, generating or issuing codes fails with a permission error, because those batches now also write the readable code copy.
3. Open `/admin/inventory` > **Check Firestore rules**: it must say OK (it now also probes `adminCodes`).
4. QRs created before r6 have no readable code copy. For the ones you still need, open Details / Edit > issue a new code once (the old code stops working).
5. Hard-refresh phones once (or wait for the new deploy) so nobody keeps the old page that triggered translation.

---

# Earlier release: r5-admin-delete

## 1. Publish `firestore.rules`  (REQUIRED: without it, deleting QRs fails with "You don't have permission to do that")

The file in this project already allows admins to delete QR records. The error appears when the rules that are
**published in Firebase** are older than this file. Publishing is a manual step; deploying the website does not do it.

### A. Firebase console (no tools needed)
1. Open <https://console.firebase.google.com> and pick your QRwith project.
2. Left menu: **Build > Firestore Database**, then the **Rules** tab.
3. Select everything in the editor (Ctrl+A) and delete it.
4. Open `firestore.rules` from this project in any text editor, copy ALL of it (Ctrl+A, Ctrl+C), paste it into the console editor.
5. Check that line 3 reads `// RULES RELEASE: r5-admin-delete`. That is how you know the new file is the one in the editor.
6. Click **Publish**. Wait about a minute.
7. Open `/admin/inventory` and press **Check Firestore rules** (Danger zone). It must say "Firestore rules OK".
   If it still lists blocked actions, reload the Rules tab and make sure line 3 is there and Publish really completed.

### B. Firebase CLI
```powershell
npm install -g firebase-tools
firebase login
copy .firebaserc.example .firebaserc      # then put your project id inside
firebase deploy --only firestore:rules
```
Run it in the project folder (where `firebase.json` is). `firebase deploy --only firestore` also publishes indexes (none are needed).

### C. If it still says "permission"
- The signed-in account needs a document `admins/<its UID>` (Firestore > Data > `admins`). The UID is in Authentication > Users.
- Sign out and in again after changing rules or admins.

## 2. What changed in the rules
- admins can delete `qrCodes`, `publicQr`, `activationCodes` and `adminNotes` documents (batch deletes included);
- new collection `adminNotes/{token}` (admin-only);
- nothing is opened up for owners or visitors; activation codes are still stored only as hashes.

## 3. Other release notes
- No new Firestore indexes. No new npm packages: `npm install` is not required.
- `NEXT_PUBLIC_SITE_URL` must be `https://qride-live.vercel.app` in Vercel (Production) before generating or printing. The admin page shows the address and warns if it is wrong. Changing an environment variable needs a redeploy.
- New fields written by admins: `adminProtected` (on `qrCodes`). Nothing to migrate: it is simply absent on older records.
- Numbers (No.) are computed from the creation order, they are not stored. Deleting QRs renumbers the later ones.
- The admin list loads up to 2000 QRs (1 read each) per refresh.
