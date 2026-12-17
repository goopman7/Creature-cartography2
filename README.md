## What's New in v6.3 (Launch-Ready Play Store & Growth Release)
- **Automatic "What's New" Update Modal:** Returning users automatically see a clean, dismissible release notes card once per version bump (configured via `APP_VERSION` + `RELEASE_NOTES` in `config.js`) and can re-open it anytime from `☰ Menu → What's New`.
- **Google Play UGC & Safety Compliance:** Full 1-on-1 **User Blocking** (`blocked_users` table + DB-level DM guard + unblock manager in Settings), **User Reporting**, dedicated **In-App Account Deletion** (`delete_my_account()` RPC inside Settings), and published **Child Safety / CSAE Standards** (`privacy.html#child-safety` + Terms of Use).
- **Shareable Deep Links & Social Preview Cards:** `🔗 Share` buttons on every map pin, Full Case, Report card, and Bestiary entry generate direct `/?sighting=...` and `/?lore=...` URLs using Android's native share sheet, backed by Open Graph & Twitter Card meta tags in `index.html`.
- **Forgot Password Recovery:** Built-in password reset email trigger and automatic `PASSWORD_RECOVERY` modal inside the app.
- **Play Billing Edge Function Included:** Ready-to-deploy `supabase/functions/verify-play-purchase/index.ts` verifies and acknowledges Google Play Billing consumables and subscriptions via Android Publisher API v3.

## What's New in v6.2 (Precision Triangulation & Ethical Pro Customization)
- **Tighter Local Triangulation Intervals (No Multi-State Circles):** Added **10 mi (Trailhead)**, **25 mi (County/Valley)**, **50 mi (Local Basin — default)**, and **100 mi** search intervals plus a **Max Zone Spread Precision Cap** (±10 / ±25 / ±50 / ±100 mi). Triangulation now anchors to your active map center (or hunting party staging coordinates) and clusters locally instead of averaging sightings from across multiple states.
- **Field Agent Pro Thread Skins & Practical Perks:** Pro subscribers unlock **6 custom Hunting Party Thread Skins** (*Crimson Watch*, *Night Vision Recon*, *Lantern & Brass*, *Spectral Mist*, *FLIR Thermal*, and *Abyssal Sonar*) that theme the entire chat thread for every member in the party, plus **up to 8 photos per Field Journal log** (vs. 4 free), **unlimited daily triangulations**, and a clean **👑 Pro** flair—with zero manipulative timers, loot boxes, or pay-to-win mechanics.

## What's New in v6.1 (Monetization & Performance Update)
- **3 Free Daily Area Generations + Paid Credits / Pro Pass:** Server-enforced via Supabase (`triangulation_quotas` + atomic `consume_triangulation_run` RPC) with Google Play Billing (Digital Goods API) checkout for `triangulation_pack_10`, `triangulation_pack_30`, and `field_agent_pro_monthly`.
- **Client-Side Photo Compression + Supabase Storage (`cc-media`):** Strips hidden EXIF/GPS camera metadata, shrinks uploads to ~120 KB JPEGs via `<canvas>`, uploads to public Supabase Storage with 1-year browser caching, and serves fast URLs to every user clicking a map pin.
- **Performance Optimizations:** Coalesced Realtime refresh queue, O(1) category/agent/sighting lookup maps, Leaflet canvas rendering (`preferCanvas: true`), debounced search inputs, lazy image decoding, CSS `content-visibility: auto`, and Postgres query indexes.

# Creature Cartography v6 — Mobile Polish, Side Menu, Journal Photos, Chat Media, Avatars & Safety

## What's New in v6
1. **Custom Illustrated Globe App Icon**
   - Packaged into `icons/icon-192.png`, `icons/icon-512.png`, and Android adaptive `icons/icon-maskable-512.png`, plus displayed live in the app header, side menu, and tutorial.
2. **Fixed Mobile Header, Map Overlap & Duplicate Buttons**
   - Slimmed the top header into a single clean row (`☰ Menu`, brand logo, `+ Report`, and Profile Avatar) with zero overlapping text or multi-row button clutter.
   - Unified the Map View controls into a single scrollable top bar and cleared the Leaflet `+`/`-` zoom and attribution controls cleanly above the 5-tab mobile bottom bar.
3. **Slide-Out Side Field Menu (`☰`)**
   - Houses Explore, separate Logs & Reports, Hunting Parties, Direct Messages, Notifications, App Settings, Replay Tutorial, Help/Bugs/Suggestions, Terms of Use, and Admin Console.
4. **Separate Field Journal (Old Logs) & Sighting Reports Archive**
   - **📓 Field Journal & Old Logs**: Search, filter, edit, delete, and attach up to **4 photos per journal log**, plus **🔗 Link in Chat** to post an interactive log card straight into Hunting Party threads or DMs.
   - **📍 Sighting Reports Archive**: Separate page to view My Reports, Live Community Reports, and Archival Records.
5. **Pictures & Linked Logs in Hunting Party Threads & DMs**
   - Upload photos directly inside party chats and 1-on-1 DMs (with full-screen tap-to-zoom lightbox) and attach interactive Field Log cards.
6. **Unique Names Everywhere**
   - Case-insensitive unique enforcement for Agent Handles, Display Names, and Hunting Party Thread Names—both in the UI and via Postgres unique indexes in `supabase-schema.sql`.
7. **12 Themed Profile Pictures (Avatars)**
   - Selectable during Sign-Up and inside Edit Profile (`Atlas Compass`, `Crimson Mothman`, `Pinewood Scout`, `Timber Hound`, `Night Lantern`, `Spectral Wisp`, `Sky Radar UAP`, `Night Owl`, `Abyssal Serpent`, `Fae Luna Moth`, `Thermal Recon`, `Field Archivist`, or classic Initials).
8. **Pin Reporting & Terms of Use (Copyright, Anti-Trespassing & Anti-Doxxing)**
   - Structured **🚩 Report Pin** modal on every map pin, case file, and report listing, plus a full **⚖️ Terms of Use** modal covering copyright, zero-tolerance anti-trespassing, and anti-doxxing rules.
9. **First-Time User Interactive Tutorial**
   - Auto-launches a quick 4-step walkthrough for first-time visitors (replayable anytime from `☰ Menu → Quick Start Tutorial`).

## How to Deploy v6
1. **Run `supabase-schema.sql` in Supabase**: Open **SQL Editor → New Query**, paste the full v6 `supabase-schema.sql`, and click **Run** (safe idempotent migration — preserves all existing accounts, sightings, and parties).
2. **Extract `creature-cartography-v6.zip`** into your project folder (keep your `.well-known/` folder intact if deploying to Play Store).
3. **Upload to GitHub (`Creature-cartography2`)** — including the updated `icons/` folder — so Vercel auto-redeploys.
