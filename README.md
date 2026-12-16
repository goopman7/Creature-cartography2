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
