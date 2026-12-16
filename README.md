# Creature Cartography v5 — Ever-Evolving Atlas, Help & Bug Hub, Triangulation & Play Store Release

## What's New in v5
1. **❓ Field Help, Bug Reports & Community Evolution Hub**
   - Accessible from the top header (**❓ Help & Bugs**), the Home Screen evolution bar, and the Mobile Alerts drawer.
   - **📘 Field Guide:** Quick-start help for the Live Map, Full Case Files, Lexicon, Party Triangulation, Ranks/Titles, Creator Moderation, and Mobile Alerts.
   - **🐛 Report a Bug:** Category & severity selectors with auto-attached device/version/screen diagnostics, live status tracking (`Open`, `Investigating`, `In Progress`, `Fixed`, `Closed`), and Admin/Dev replies.
   - **💡 Suggest & Vote (Evolution Board):** Field Agents can propose new features, cryptids, or haunted locations and upvote (`▲`) ideas to steer the roadmap.
   - **🚀 Evolution Log:** Live version history and atlas telemetry.
2. **📖 Live Cloud Community Bestiary (`+ Add / Propose Lore`)**
   - Admins can publish brand-new creatures, folklore monographs, and haunted locations directly into the live Bestiary from inside the app **without editing code or redeploying**.
   - Regular users can propose new bestiary entries with photos, strengths, warnings, and weaknesses into the **Admin Lore Queue** for 1-click approval and live publishing.
3. **🛡️ Expanded Admin Moderation & Evolution Console**
   - Manage **🚩 Flags**, **🐛 Bugs**, **💡 Suggestions**, **📖 Pending Lore**, **📍 Live Reports**, and **👤 Accounts** all in one place.
4. **Carries Forward Everything from v4**
   - 🎯 Hunting Party Target Triangulation (3D spherical centroid + search zones + chat broadcast), 82 global sightings & haunted sites with 55 verified archival/site photos (including the Georgia Werewolf, Old Green Eyes of Chickamauga, Arabian Ghūl, Central State Hospital, Sorrel-Weed House, Waverly Hills, Poveglia Island, Bhangarh Fort), CARTO dark basemap pre-wired, and Google Play Store TWA + smartphone push alerts.

## How to Deploy v5 (3 Steps)
1. **Run `supabase-schema.sql` in Supabase**: Open **SQL Editor → New Query**, paste the full v5 `supabase-schema.sql`, and click **Run** (safe idempotent migration — adds `feedback_items`, `feedback_upvotes`, and `community_lexicon` without touching your existing account, sightings, or parties).
2. **Extract `creature-cartography-v5.zip`** into `D:\creature cartography` (replacing existing files — keep the `icons/` and `.well-known/` folders intact).
3. **Upload to GitHub (`Creature-cartography2`)**: Upload all files and the `icons/` + `.well-known/` folders to GitHub so Vercel auto-redeploys.
