# Deploy notes for this release

1. **Republish `firestore.rules`** (Firebase console > Firestore > Rules, or `firebase deploy --only firestore`). Changes:
   - admins may now DELETE `qrCodes` and `publicQr` documents;
   - new collection `adminNotes/{token}` readable/writable by admins only.
   Nothing else changes: activation codes are still stored as hashes, owners and visitors gain no new access.
2. **No new Firestore indexes** are required (single-field `in` and `limit` queries only).
3. `NEXT_PUBLIC_SITE_URL` must be `https://qride-live.vercel.app` in Vercel (Production) before generating or printing cards. The admin inventory page shows the address and warns if it is localhost or not https. Changing an environment variable needs a redeploy.
4. `npm install` is not needed for this release (no new packages).
5. Existing QRs keep working. Printed cards from earlier batches stay valid; cards re-issued with *Print sheet / QR sheet PDF* get new codes and the old codes stop working.
