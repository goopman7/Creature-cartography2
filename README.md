# Creature Cartography — Starter App Base

A clean, modular, zero-build starter codebase for **Creature Cartography** that runs **immediately in Demo Mode** (no server or paid tools needed) and switches seamlessly to **Live Cloud Mode** once you connect a free Supabase project.

## Folder Structure (Easy to Edit)

| File | What It Controls |
| :--- | :--- |
| `config.js` | **Paste your Supabase URL & Publishable Key here** to go from Demo Mode to Live Cloud Mode. |
| `data.js` | All **9 Cryptid Dossiers**, lore, SVG icons, **5 Ranks**, **8 Titles**, and Demo Mode seed data. Edit this to add new cryptids or tweak rank requirements! |
| `styles.css` | Colors, dark topographic background, responsive mobile layout. Change the CSS variables at the top to re-theme the whole app. |
| `index.html` | Page layout (Header, Home Screen, Map View, Hunting Parties Drawer, DM Drawer, Modals). |
| `app.js` | Full app logic: Map, Upvotes, Private Accounts, Invite-Only Parties, Realtime Chat, Field Logbook, and Admin Moderation Console. |
| `supabase-schema.sql` | One-click SQL script that creates all database tables, Row Level Security (RLS) policies, Admin ban/delete rules, and Realtime chat in Supabase. |

---

## Step 1: Test & Edit Locally First (0 Setup)
1. Unzip `creature-cartography-starter.zip`.
2. Double-click `index.html` (or open the folder in **VS Code** with the free **Live Server** extension, or upload the folder to **Firebase Studio** / **Replit** / **GitHub**).
3. It boots straight into **Demo Mode** as `@NightScout` with **Admin** access enabled so you can test the map, party chats, private accounts, logbook, ranks, titles, and the **🛡️ Admin Moderation Console** (flagged reports, delete sightings, ban/unban accounts).

---

## Step 2: Connect Free Live Data (Supabase)
When you want real user accounts, shared sightings across phones, live Realtime chat, and real Admin moderation:

1. Create a free account & project at **https://supabase.com**.
2. In your Supabase Dashboard, open **SQL Editor → New Query**.
3. Copy and paste the entire contents of `supabase-schema.sql` and click **Run**.
4. Open **Settings → API Keys** (or click the **Connect** button at the top of your Supabase project) and copy:
   - Your **Project URL** (`https://xxxxx.supabase.co`)
   - Your **Publishable Key** (`sb_publishable_...`) — *Never paste your Secret key into frontend code!*
5. Paste both values into `config.js` and save.
6. Refresh `index.html` — the header badge will switch from **Demo Mode** to **Live Cloud**.
7. Click **Sign In → Create Account** inside the app to register your own account.
8. To unlock the **🛡️ Admin** button for your real account, run this one line in Supabase's **SQL Editor** (replacing `@YourHandle` with the handle you signed up with):
   ```sql
   update public.profiles set is_admin = true where handle = '@YourHandle';
   ```
9. Refresh the app — the **🛡️ Admin** moderation console is now locked strictly to your account and enforced by Supabase database security rules.

---

## Step 3: Publish Live Whenever You're Ready ($0)
1. Push this folder to a free **GitHub** repository.
2. Import that repository into **Vercel** (`vercel.com/new`) or enable **GitHub Pages**.
3. Every time you edit a file and save/push it, your live phone link updates automatically in ~30 seconds.
