# Publishing Creature Cartography to the Google Play Store (Android TWA)

Because v4 includes a full **Web App Manifest (`manifest.json`)**, **Service Worker (`sw.js`)**, **Maskable Android Icons (`icons/`)**, **Mobile Bottom Navigation**, and **Device Push Notifications**, you can package your live Vercel site (`https://creature-cartography2.vercel.app`) directly into an official Google Play Store Android App Bundle (`.aab`) using a **Trusted Web Activity (TWA)**—so every update you push to GitHub/Vercel updates your Play Store app automatically!

## Step 1: Register Your Google Play Developer Account
1. Go to `https://play.google.com/console` and sign up for a Google Play Developer account ($25 one-time registration fee).
2. Verify your identity and create a new app named **Creature Cartography**.

## Step 2: Generate the Signed Android App Bundle (`.aab`) with PWABuilder (Easiest — Zero Android Studio Needed)
1. Deploy v4 to `https://creature-cartography2.vercel.app` first and confirm the site loads cleanly.
2. Open `https://www.pwabuilder.com` in your browser, paste `https://creature-cartography2.vercel.app`, and click **Start**.
3. Confirm the **Manifest** and **Service Worker** scores are green, then click **Package for Stores → Android → Generate Package**.
4. In the Android options:
   - **Package ID:** `com.creaturecartography.atlas`
   - **App Name:** `Creature Cartography`
   - **Signing Key:** Choose **New** (save the generated `.keystore` file and passwords in a safe folder—you will need them for future store metadata updates!).
   - **Enable Notifications Delegation:** Check **ON** so Android routes notifications natively through the app without showing a Chrome banner.
5. Click **Download Package**. Inside the ZIP you will get:
   - Your `.aab` file (to upload to Google Play Console)
   - `assetlinks.json` containing your app's **SHA-256 certificate fingerprint**

## Step 3: Remove the Chrome Address Bar with `assetlinks.json`
1. Upload the `.aab` to Google Play Console (**Testing → Closed testing** or **Production**).
2. In Google Play Console, open **Setup → App signing** and copy the **SHA-256 certificate fingerprint** for **App signing key certificate**.
3. Open `.well-known/assetlinks.json` in your GitHub repo (`Creature-cartography2`), replace `REPLACE_WITH_YOUR_GOOGLE_PLAY_APP_SIGNING_SHA256_FINGERPRINT` with that exact fingerprint, and commit.
4. Once Vercel deploys, visit `https://creature-cartography2.vercel.app/.well-known/assetlinks.json` to verify it returns valid JSON. Android will then launch Creature Cartography completely full-screen like a native app!

## Step 4: True Closed-App Background Push Notifications (Optional Next Upgrade)
Right now, notifications trigger live whenever the app or a background tab is open, and `sw.js` + `supabase-schema.sql` (`push_subscriptions` table) are already wired for full closed-app Web Push. When you're ready for background alerts even while the phone is locked:
1. Generate a free VAPID key pair (`npx web-push generate-vapid-keys`).
2. Paste the public VAPID key into `VAPID_PUBLIC_KEY` in `config.js`.
3. Add a lightweight Supabase Edge Function triggered by Database Webhooks on `sightings`, `party_messages`, and `direct_messages` to push payloads to saved rows in `push_subscriptions`.

## Step 5: Privacy Policy & Data Safety URLs (Required by Google Play Console)
Once deployed to Vercel, paste these direct URLs into Google Play Console under **App content → Privacy policy** and **Data safety → Account deletion URL**:
- **Privacy Policy URL:** `https://creature-cartography2.vercel.app/privacy.html`
- **Account / Data Deletion URL:** `https://creature-cartography2.vercel.app/privacy.html#data-deletion`
- **Child Safety (CSAE) Standards URL:** `https://creature-cartography2.vercel.app/privacy.html#child-safety`

## Step 6: Configure Google Play Billing for Extra Triangulations (v6.1)
1. In **PWABuilder → Android Options**, toggle **Google Play Billing** to **ON** so the Digital Goods API is enabled inside your TWA.
2. In **Google Play Console → Monetize → Products**, create matching product IDs:
   - **In-app product (consumable):** `triangulation_pack_10` — $1.99 (10 Extra Area Scans)
   - **In-app product (consumable):** `triangulation_pack_30` — $4.99 (30 Extra Area Scans)
   - **Subscription:** `field_agent_pro_monthly` — $4.99/month (Unlimited Daily Scans + Pro)
3. Deploy the included Supabase Edge Function (`supabase/functions/verify-play-purchase/index.ts`):
   ```bash
   supabase secrets set GOOGLE_PLAY_PACKAGE_NAME=com.creaturecartography.atlas
   supabase secrets set GOOGLE_SERVICE_ACCOUNT_JSON='{"type":"service_account",...}'
   supabase functions deploy verify-play-purchase
   ```
4. In **Supabase → Authentication → URL Configuration**, set **Site URL** to `https://creature-cartography2.vercel.app` and add `https://creature-cartography2.vercel.app/**` to **Redirect URLs** so sign-up confirmations and Forgot Password recovery links return straight to your app.
