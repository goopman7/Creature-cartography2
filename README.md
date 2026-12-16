# Creature Cartography v3 — Upgrade & Deployment Guide

## What's New in v3
1. **Unified `Ghosts / Demons / Angels` Dossier with 3 Distinct Sub-Cards** — Click the main dossier card or jump straight into **Ghosts**, **Demons**, or **Angels** sub-cards from the Home Screen or inside the Map Dossier Panel. Each sub-card has its own threat rating, lore, strengths, field warnings, non-pop-culture weaknesses, and sub-type sighting filter.
2. **Lore-Accurate Field Dossiers (Real-Being Framing)** — All 9 catalogued dossiers now include **Documented Strengths**, **Field Safety Warnings**, and **Non-Pop-Culture Weaknesses** (including Fire, traditional folkloric deterrents where historically authentic, or **Currently Unknown** where no verified weakness exists).
3. **Preloaded Historical & Modern Sightings + Card-Style Map Popups** — 45+ historical (1764–2007) and modern (2022–2026) sightings with bespoke atmospheric field-evidence visuals load automatically on BOTH Demo Mode and Live Cloud Mode alongside live user sightings, complete with photo upload / image URL support on new reports.
4. **Live Auto-Updating Global Map** — Supabase Realtime syncs `sightings`, `sighting_upvotes`, `sighting_flags`, `hunting_parties`, `party_members`, `party_messages`, and `direct_messages` live without resetting your map view.
5. **Hunting Party Creator & Thread Management**:
   - **Members in Group Roster** right inside the party thread with member roles, clickable profiles, and 1-click **💬 DM** buttons from both the roster and chat messages.
   - **Creator / Leader Controls**: Edit Party Details (name, region, target, staging coordinates, description, Public vs. Invite-Only, regenerate invite code, disband party), set/edit the **Pinned Thread Topic**, assign **Member Roles**, approve/deny join requests, **Remove (kick)** members, **⛔ Ban & ✅ Unban** users from the party (enforced in Supabase RLS so banned users cannot rejoin, use the invite code, or read/post in the thread), and edit/delete messages.
6. **Profile Editing & Private Access Request Approvals** — Edit your own Display Name, Region, Field Gear, and Bio, view active Hunting Parties on profiles, and approve/deny incoming private profile access requests.

## How to Deploy on Your Laptop (3 Fast Steps)
1. **Run `supabase-schema.sql` in Supabase**:
   - Open your Supabase Dashboard → **SQL Editor → New Query**.
   - Paste the entire contents of `supabase-schema.sql` and click **Run**.
   - It uses `add column if not exists` and `drop policy if exists`, so it safely upgrades your existing database without touching your account or existing parties.
2. **Replace the files in `D:\creature cartography`**:
   - Extract this ZIP into your `D:\creature cartography` folder and overwrite the old files (`config.js` already has your live Supabase URL and Publishable Key!).
3. **Push to GitHub**:
   - Commit and push your updated files to GitHub — Vercel will auto-deploy `creature-cartography2.vercel.app` in ~30 seconds.
