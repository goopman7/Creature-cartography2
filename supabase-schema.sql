-- ============================================================================
-- CREATURE CARTOGRAPHY v6 — SUPABASE SCHEMA, MIGRATION & SECURITY POLICIES
-- ============================================================================
-- SAFE TO RUN ON AN EXISTING DATABASE (preserves your account & parties!).
-- How to run:
-- 1. Open Supabase Dashboard -> SQL Editor -> New Query
-- 2. Paste this ENTIRE file and click "Run"
-- 3. Promote yourself to Admin (if not already):
--      update public.profiles set is_admin = true where handle = '@YourHandle';
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null,
  display_name text not null,
  initials text not null default 'FA',
  avatar_color text not null default '#0284c7',
  region text not null default 'Unassigned Sector',
  gear text not null default 'Field Notebook, Headlamp',
  bio text not null default 'Field Cartographer.',
  is_private boolean not null default false,
  equipped_title text not null default 'night_owl',
  total_logs integer not null default 0,
  total_hours numeric(7,2) not null default 0,
  is_admin boolean not null default false,
  is_banned boolean not null default false,
  ban_reason text,
  created_at timestamptz not null default now()
);

-- 2. SIGHTINGS
create table if not exists public.sightings (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  sub_type text,
  uncat_name text,
  title text not null,
  location text not null,
  lat double precision not null,
  lng double precision not null,
  sighting_date date not null default current_date,
  description text not null,
  image_url text,
  created_at timestamptz not null default now()
);

-- Safe migrations for existing sightings table
alter table public.sightings add column if not exists sub_type text;
alter table public.sightings add column if not exists image_url text;

-- 3. SIGHTING UPVOTES
create table if not exists public.sighting_upvotes (
  sighting_id uuid not null references public.sightings(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (sighting_id, user_id)
);

-- 4. SIGHTING FLAGS (MODERATION QUEUE)
create table if not exists public.sighting_flags (
  id uuid primary key default gen_random_uuid(),
  sighting_id uuid not null references public.sightings(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);

-- 5. PERSONAL FIELD INVESTIGATION LOGS
create table if not exists public.field_logs (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  location text not null,
  log_date date not null default current_date,
  hours numeric(5,2) not null default 1,
  notes text not null,
  created_at timestamptz not null default now()
);

-- 6. HUNTING PARTIES (PUBLIC + INVITE-ONLY + PINNED THREAD TOPIC)
create table if not exists public.hunting_parties (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  region text not null,
  lat double precision not null,
  lng double precision not null,
  leader_id uuid not null references public.profiles(id) on delete cascade,
  invite_only boolean not null default false,
  invite_code text,
  description text not null,
  pinned_topic text,
  created_at timestamptz not null default now()
);

alter table public.hunting_parties add column if not exists pinned_topic text;

-- 7. PARTY MEMBERS, ROLES & PARTY-LEVEL BANS
create table if not exists public.party_members (
  party_id uuid not null references public.hunting_parties(id) on delete cascade,
  agent_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'member' check (status in ('member', 'pending', 'banned')),
  role text not null default 'Scout',
  ban_reason text,
  joined_at timestamptz not null default now(),
  primary key (party_id, agent_id)
);

alter table public.party_members add column if not exists role text not null default 'Scout';
alter table public.party_members add column if not exists ban_reason text;

-- Safely upgrade existing party_members status check constraint to allow 'banned'
do $$
declare
  con_name text;
begin
  for con_name in
    select c.conname
    from pg_constraint c
    join pg_class t on t.oid = c.conrelid
    join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'public'
      and t.relname = 'party_members'
      and c.contype = 'c'
      and pg_get_constraintdef(c.oid) ilike '%status%'
  loop
    execute format('alter table public.party_members drop constraint %I', con_name);
  end loop;

  alter table public.party_members
    add constraint party_members_status_check
    check (status in ('member', 'pending', 'banned'));
end $$;

-- 8. PARTY CHAT MESSAGES (WITH EDIT SUPPORT)
create table if not exists public.party_messages (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.hunting_parties(id) on delete cascade,
  agent_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  coord_lat double precision,
  coord_lng double precision,
  coord_label text,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.party_messages add column if not exists edited_at timestamptz;

-- 9. DIRECT MESSAGES (1-ON-1)
create table if not exists public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  coord_lat double precision,
  coord_lng double precision,
  coord_label text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 10. PRIVATE PROFILE ACCESS REQUESTS
create table if not exists public.profile_access_requests (
  target_agent_id uuid not null references public.profiles(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz not null default now(),
  primary key (target_agent_id, requester_id)
);

-- ============================================================================
-- HELPER FUNCTIONS (SECURITY DEFINER -> PREVENTS RLS RECURSION)
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_admin = true
  );
$$;

create or replace function public.is_not_banned()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and is_banned = false
  );
$$;

create or replace function public.is_party_member(p_party_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.party_members
    where party_id = p_party_id
      and agent_id = auth.uid()
      and status = 'member'
  );
$$;

create or replace function public.is_party_leader(p_party_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.hunting_parties
    where id = p_party_id and leader_id = auth.uid()
  );
$$;

create or replace function public.is_banned_from_party(p_party_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.party_members
    where party_id = p_party_id
      and agent_id = auth.uid()
      and status = 'banned'
  );
$$;

-- Server-verified invite code join for invite-only hunting parties (blocks party-banned users)
create or replace function public.join_party_with_code(p_party_id uuid, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  matched boolean;
begin
  if auth.uid() is null or not public.is_not_banned() or public.is_banned_from_party(p_party_id) then
    return false;
  end if;

  select exists (
    select 1 from public.hunting_parties
    where id = p_party_id
      and (
        invite_only = false
        or upper(trim(coalesce(invite_code, ''))) = upper(trim(coalesce(p_code, '')))
      )
  ) into matched;

  if not matched then
    return false;
  end if;

  insert into public.party_members (party_id, agent_id, status, role, ban_reason)
  values (p_party_id, auth.uid(), 'member', 'Scout', null)
  on conflict (party_id, agent_id)
  do update set status = 'member', ban_reason = null
  where public.party_members.status <> 'banned';

  return true;
end;
$$;

-- ============================================================================
-- TRIGGERS: AUTO-CREATE PROFILE, PROTECT ADMIN COLUMNS, SYNC LOG STATS
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_handle text;
  raw_name text;
  clean_initials text;
begin
  raw_name := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1));
  raw_handle := coalesce(nullif(trim(new.raw_user_meta_data->>'handle'), ''), '@' || regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  if left(raw_handle, 1) <> '@' then
    raw_handle := '@' || raw_handle;
  end if;
  clean_initials := upper(left(regexp_replace(raw_name, '[^a-zA-Z0-9]', '', 'g'), 2));
  if length(clean_initials) = 0 then clean_initials := 'FA'; end if;

  insert into public.profiles (id, handle, display_name, initials)
  values (new.id, raw_handle, raw_name, clean_initials)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.protect_admin_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.is_banned := old.is_banned;
    new.ban_reason := old.ban_reason;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_admin_columns on public.profiles;
create trigger trg_protect_admin_columns
  before update on public.profiles
  for each row execute function public.protect_admin_columns();

create or replace function public.sync_profile_log_stats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_id uuid;
begin
  target_id := coalesce(new.agent_id, old.agent_id);
  update public.profiles p
  set
    total_logs = (select count(*) from public.field_logs where agent_id = target_id),
    total_hours = coalesce((select sum(hours) from public.field_logs where agent_id = target_id), 0)
  where p.id = target_id;
  return null;
end;
$$;

drop trigger if exists trg_sync_profile_log_stats on public.field_logs;
create trigger trg_sync_profile_log_stats
  after insert or update or delete on public.field_logs
  for each row execute function public.sync_profile_log_stats();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES (IDEMPOTENT)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.sightings enable row level security;
alter table public.sighting_upvotes enable row level security;
alter table public.sighting_flags enable row level security;
alter table public.field_logs enable row level security;
alter table public.hunting_parties enable row level security;
alter table public.party_members enable row level security;
alter table public.party_messages enable row level security;
alter table public.direct_messages enable row level security;
alter table public.profile_access_requests enable row level security;

-- PROFILES
drop policy if exists "Profiles readable by everyone" on public.profiles;
create policy "Profiles readable by everyone" on public.profiles
  for select using (true);

drop policy if exists "Users update own profile or admin updates any" on public.profiles;
create policy "Users update own profile or admin updates any" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

-- SIGHTINGS
drop policy if exists "Sightings readable by everyone" on public.sightings;
create policy "Sightings readable by everyone" on public.sightings
  for select using (true);

drop policy if exists "Active users can create sightings" on public.sightings;
create policy "Active users can create sightings" on public.sightings
  for insert with check (auth.uid() = agent_id and public.is_not_banned());

drop policy if exists "Authors or admins can delete sightings" on public.sightings;
create policy "Authors or admins can delete sightings" on public.sightings
  for delete using (auth.uid() = agent_id or public.is_admin());

-- UPVOTES
drop policy if exists "Upvotes readable by everyone" on public.sighting_upvotes;
create policy "Upvotes readable by everyone" on public.sighting_upvotes
  for select using (true);

drop policy if exists "Active users can upvote" on public.sighting_upvotes;
create policy "Active users can upvote" on public.sighting_upvotes
  for insert with check (auth.uid() = user_id and public.is_not_banned());

drop policy if exists "Users remove own upvotes" on public.sighting_upvotes;
create policy "Users remove own upvotes" on public.sighting_upvotes
  for delete using (auth.uid() = user_id);

-- FLAGS
drop policy if exists "Admins and reporters view flags" on public.sighting_flags;
create policy "Admins and reporters view flags" on public.sighting_flags
  for select using (public.is_admin() or auth.uid() = reporter_id);

drop policy if exists "Active users can flag sightings" on public.sighting_flags;
create policy "Active users can flag sightings" on public.sighting_flags
  for insert with check (auth.uid() = reporter_id and public.is_not_banned());

drop policy if exists "Admins can clear flags" on public.sighting_flags;
create policy "Admins can clear flags" on public.sighting_flags
  for delete using (public.is_admin());

-- FIELD LOGS
drop policy if exists "Users view own field logs" on public.field_logs;
create policy "Users view own field logs" on public.field_logs
  for select using (auth.uid() = agent_id or public.is_admin());

drop policy if exists "Active users create field logs" on public.field_logs;
create policy "Active users create field logs" on public.field_logs
  for insert with check (auth.uid() = agent_id and public.is_not_banned());

drop policy if exists "Users delete own field logs" on public.field_logs;
create policy "Users delete own field logs" on public.field_logs
  for delete using (auth.uid() = agent_id or public.is_admin());

-- HUNTING PARTIES
drop policy if exists "Parties readable by everyone" on public.hunting_parties;
create policy "Parties readable by everyone" on public.hunting_parties
  for select using (true);

drop policy if exists "Active users create hunting parties" on public.hunting_parties;
create policy "Active users create hunting parties" on public.hunting_parties
  for insert with check (auth.uid() = leader_id and public.is_not_banned());

drop policy if exists "Leaders or admins update parties" on public.hunting_parties;
create policy "Leaders or admins update parties" on public.hunting_parties
  for update using (auth.uid() = leader_id or public.is_admin());

drop policy if exists "Leaders or admins delete parties" on public.hunting_parties;
create policy "Leaders or admins delete parties" on public.hunting_parties
  for delete using (auth.uid() = leader_id or public.is_admin());

-- PARTY MEMBERS
drop policy if exists "Party memberships readable" on public.party_members;
create policy "Party memberships readable" on public.party_members
  for select using (true);

drop policy if exists "Active users join or request party" on public.party_members;
create policy "Active users join or request party" on public.party_members
  for insert with check (
    public.is_not_banned()
    and (
      (
        auth.uid() = agent_id
        and status in ('member', 'pending')
        and not public.is_banned_from_party(party_id)
        and (
          status = 'pending'
          or public.is_party_leader(party_id)
          or exists (
            select 1 from public.hunting_parties hp
            where hp.id = party_id and hp.invite_only = false
          )
        )
      )
      or public.is_party_leader(party_id)
      or public.is_admin()
    )
  );

drop policy if exists "Leaders or admins approve members" on public.party_members;
create policy "Leaders or admins approve members" on public.party_members
  for update using (public.is_party_leader(party_id) or public.is_admin());

drop policy if exists "Members leave or leaders/admins remove" on public.party_members;
create policy "Members leave or leaders/admins remove" on public.party_members
  for delete using (
    (auth.uid() = agent_id and status <> 'banned')
    or public.is_party_leader(party_id)
    or public.is_admin()
  );

-- PARTY MESSAGES
drop policy if exists "Members or admins read party chat" on public.party_messages;
create policy "Members or admins read party chat" on public.party_messages
  for select using (public.is_party_member(party_id) or public.is_party_leader(party_id) or public.is_admin());

drop policy if exists "Active party members send messages" on public.party_messages;
create policy "Active party members send messages" on public.party_messages
  for insert with check (auth.uid() = agent_id and public.is_not_banned() and (public.is_party_member(party_id) or public.is_party_leader(party_id)));

drop policy if exists "Authors edit own party messages" on public.party_messages;
create policy "Authors edit own party messages" on public.party_messages
  for update using (auth.uid() = agent_id and public.is_not_banned());

drop policy if exists "Authors or admins delete party messages" on public.party_messages;
drop policy if exists "Authors leaders or admins delete party messages" on public.party_messages;
create policy "Authors leaders or admins delete party messages" on public.party_messages
  for delete using (auth.uid() = agent_id or public.is_party_leader(party_id) or public.is_admin());

-- DIRECT MESSAGES
drop policy if exists "Participants or admins read DMs" on public.direct_messages;
create policy "Participants or admins read DMs" on public.direct_messages
  for select using (auth.uid() = sender_id or auth.uid() = recipient_id or public.is_admin());

drop policy if exists "Active users send DMs" on public.direct_messages;
create policy "Active users send DMs" on public.direct_messages
  for insert with check (auth.uid() = sender_id and public.is_not_banned());

drop policy if exists "Recipients mark DMs read" on public.direct_messages;
create policy "Recipients mark DMs read" on public.direct_messages
  for update using (auth.uid() = recipient_id);

-- PRIVATE PROFILE ACCESS REQUESTS
drop policy if exists "Targets and requesters view access requests" on public.profile_access_requests;
create policy "Targets and requesters view access requests" on public.profile_access_requests
  for select using (auth.uid() = target_agent_id or auth.uid() = requester_id or public.is_admin());

drop policy if exists "Active users request private access" on public.profile_access_requests;
create policy "Active users request private access" on public.profile_access_requests
  for insert with check (auth.uid() = requester_id and public.is_not_banned());

drop policy if exists "Profile owners approve access" on public.profile_access_requests;
create policy "Profile owners approve access" on public.profile_access_requests
  for update using (auth.uid() = target_agent_id);

drop policy if exists "Profile owners or requesters delete access requests" on public.profile_access_requests;
create policy "Profile owners or requesters delete access requests" on public.profile_access_requests
  for delete using (auth.uid() = target_agent_id or auth.uid() = requester_id);

-- ============================================================================
-- ENABLE REALTIME FOR LIVE AUTO-UPDATING MAP & CHAT (SAFE IF ALREADY ADDED)
-- ============================================================================
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'sightings',
    'sighting_upvotes',
    'sighting_flags',
    'party_messages',
    'direct_messages',
    'hunting_parties',
    'party_members'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- ============================================================================
-- v4 ADDITIONS: MOBILE PUSH SUBSCRIPTIONS & IN-APP NOTIFICATIONS CENTER
-- ============================================================================

-- 11. USER NOTIFICATIONS LOG (Synced live across desktop & smartphone)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'sighting',
  title text not null,
  body text not null,
  target_ref text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 12. PUSH SUBSCRIPTIONS (Web Push / Android TWA / Capacitor FCM tokens)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  platform text not null default 'web',
  endpoint_or_token text not null,
  p256dh text,
  auth_key text,
  prefs jsonb not null default '{"sightings":true,"dms":true,"parties":true,"admin":true}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint_or_token)
);

alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

drop policy if exists "Users read own notifications" on public.notifications;
create policy "Users read own notifications" on public.notifications
  for select using (auth.uid() = user_id);

drop policy if exists "Active users create notifications" on public.notifications;
create policy "Active users create notifications" on public.notifications
  for insert with check (public.is_not_banned());

drop policy if exists "Users mark own notifications read" on public.notifications;
create policy "Users mark own notifications read" on public.notifications
  for update using (auth.uid() = user_id);

drop policy if exists "Users delete own notifications" on public.notifications;
create policy "Users delete own notifications" on public.notifications
  for delete using (auth.uid() = user_id);

drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

do $$
begin
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then
    null;
  end;
end $$;

-- ============================================================================
-- v5 ADDITIONS: HELP, BUG REPORTS, SUGGESTIONS VOTING & LIVE COMMUNITY LEXICON
-- ============================================================================

-- 13. FEEDBACK ITEMS (BUG REPORTS & FEATURE / LORE SUGGESTIONS)
create table if not exists public.feedback_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('bug', 'suggestion')),
  category text not null default 'General',
  severity text not null default 'Normal',
  title text not null,
  description text not null,
  device_info text,
  status text not null default 'open',
  admin_response text,
  created_at timestamptz not null default now()
);

-- 14. FEEDBACK UPVOTES (COMMUNITY VOTING ON SUGGESTIONS)
create table if not exists public.feedback_upvotes (
  feedback_id uuid not null references public.feedback_items(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (feedback_id, user_id)
);

-- 15. LIVE COMMUNITY LEXICON / BESTIARY (EVER-EXPANDING ENTRIES WITHOUT REDEPLOY)
create table if not exists public.community_lexicon (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  subtitle text not null,
  entry_group text not null default 'Cryptids & Folklore',
  category text not null default 'uncatalogued',
  match_query text,
  color text not null default '#38bdf8',
  threat text not null default 'Moderate',
  region text not null,
  era text not null default 'Historical & Modern',
  etymology text,
  morphology text,
  summary text not null,
  lore text not null,
  strengths jsonb not null default '[]'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  weaknesses jsonb not null default '[]'::jsonb,
  image_url text,
  image_caption text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

alter table public.feedback_items enable row level security;
alter table public.feedback_upvotes enable row level security;
alter table public.community_lexicon enable row level security;

-- FEEDBACK ITEMS POLICIES
drop policy if exists "Suggestions public and bugs visible to author or admin" on public.feedback_items;
create policy "Suggestions public and bugs visible to author or admin" on public.feedback_items
  for select using (
    kind = 'suggestion'
    or auth.uid() = user_id
    or public.is_admin()
  );

drop policy if exists "Active users submit bugs or suggestions" on public.feedback_items;
create policy "Active users submit bugs or suggestions" on public.feedback_items
  for insert with check (auth.uid() = user_id and public.is_not_banned());

drop policy if exists "Admins update feedback status and replies" on public.feedback_items;
create policy "Admins update feedback status and replies" on public.feedback_items
  for update using (public.is_admin());

drop policy if exists "Authors or admins delete feedback items" on public.feedback_items;
create policy "Authors or admins delete feedback items" on public.feedback_items
  for delete using (auth.uid() = user_id or public.is_admin());

-- FEEDBACK UPVOTES POLICIES
drop policy if exists "Feedback upvotes readable by everyone" on public.feedback_upvotes;
create policy "Feedback upvotes readable by everyone" on public.feedback_upvotes
  for select using (true);

drop policy if exists "Active users upvote suggestions" on public.feedback_upvotes;
create policy "Active users upvote suggestions" on public.feedback_upvotes
  for insert with check (auth.uid() = user_id and public.is_not_banned());

drop policy if exists "Users remove own suggestion upvotes" on public.feedback_upvotes;
create policy "Users remove own suggestion upvotes" on public.feedback_upvotes
  for delete using (auth.uid() = user_id);

-- COMMUNITY LEXICON POLICIES
drop policy if exists "Approved lexicon public and pending visible to author or admin" on public.community_lexicon;
create policy "Approved lexicon public and pending visible to author or admin" on public.community_lexicon
  for select using (
    status = 'approved'
    or auth.uid() = author_id
    or public.is_admin()
  );

drop policy if exists "Active users propose lexicon entries" on public.community_lexicon;
create policy "Active users propose lexicon entries" on public.community_lexicon
  for insert with check (
    auth.uid() = author_id
    and public.is_not_banned()
    and (status = 'pending' or public.is_admin())
  );

drop policy if exists "Admins approve or edit community lexicon entries" on public.community_lexicon;
create policy "Admins approve or edit community lexicon entries" on public.community_lexicon
  for update using (public.is_admin());

drop policy if exists "Authors or admins delete community lexicon entries" on public.community_lexicon;
create policy "Authors or admins delete community lexicon entries" on public.community_lexicon
  for delete using (auth.uid() = author_id or public.is_admin());

do $$
declare
  tbl text;
begin
  foreach tbl in array array['feedback_items', 'feedback_upvotes', 'community_lexicon']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;

-- ============================================================================
-- v6 ADDITIONS: THEMED AVATARS, UNIQUE NAMES, CHAT/JOURNAL PHOTOS, LINKED LOGS
-- & ENHANCED PIN REPORTING (DOXXING / TRESPASSING / COPYRIGHT)
-- ============================================================================

-- 16. PROFILE AVATAR PRESETS
alter table public.profiles add column if not exists avatar_preset text not null default 'compass';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  raw_handle text;
  raw_name text;
  raw_avatar text;
  clean_initials text;
  suffix int := 1;
  candidate_handle text;
  candidate_name text;
begin
  raw_name := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1));
  raw_handle := coalesce(nullif(trim(new.raw_user_meta_data->>'handle'), ''), '@' || regexp_replace(split_part(new.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g'));
  raw_avatar := coalesce(nullif(trim(new.raw_user_meta_data->>'avatar_preset'), ''), 'compass');
  if left(raw_handle, 1) <> '@' then
    raw_handle := '@' || raw_handle;
  end if;

  candidate_handle := raw_handle;
  while exists (select 1 from public.profiles where lower(trim(handle)) = lower(trim(candidate_handle))) loop
    suffix := suffix + 1;
    candidate_handle := raw_handle || suffix::text;
  end loop;

  suffix := 1;
  candidate_name := raw_name;
  while exists (select 1 from public.profiles where lower(trim(display_name)) = lower(trim(candidate_name))) loop
    suffix := suffix + 1;
    candidate_name := raw_name || ' ' || suffix::text;
  end loop;

  clean_initials := upper(left(regexp_replace(candidate_name, '[^a-zA-Z0-9]', '', 'g'), 2));
  if length(clean_initials) = 0 then clean_initials := 'FA'; end if;

  insert into public.profiles (id, handle, display_name, initials, avatar_preset)
  values (new.id, candidate_handle, candidate_name, clean_initials, raw_avatar)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- 17. SAFELY DEDUPLICATE LEGACY DUPLICATES & ENFORCE CASE-INSENSITIVE UNIQUE NAMES
do $$
declare
  rec record;
begin
  for rec in
    select id, handle, row_number() over (partition by lower(trim(handle)) order by created_at asc, id asc) as rn
    from public.profiles
  loop
    if rec.rn > 1 then
      update public.profiles set handle = trim(rec.handle) || rec.rn::text where id = rec.id;
    end if;
  end loop;

  for rec in
    select id, display_name, row_number() over (partition by lower(trim(display_name)) order by created_at asc, id asc) as rn
    from public.profiles
  loop
    if rec.rn > 1 then
      update public.profiles set display_name = trim(rec.display_name) || ' (' || rec.rn::text || ')' where id = rec.id;
    end if;
  end loop;

  for rec in
    select id, name, row_number() over (partition by lower(trim(name)) order by created_at asc, id asc) as rn
    from public.hunting_parties
  loop
    if rec.rn > 1 then
      update public.hunting_parties set name = trim(rec.name) || ' #' || rec.rn::text where id = rec.id;
    end if;
  end loop;
end $$;

create unique index if not exists idx_profiles_handle_unique_ci
  on public.profiles (lower(trim(handle)));

create unique index if not exists idx_profiles_display_name_unique_ci
  on public.profiles (lower(trim(display_name)));

create unique index if not exists idx_hunting_parties_name_unique_ci
  on public.hunting_parties (lower(trim(name)));

-- 18. FIELD JOURNAL LOG PHOTOS & EDIT SUPPORT
alter table public.field_logs add column if not exists image_url text;
alter table public.field_logs add column if not exists images jsonb not null default '[]'::jsonb;

drop policy if exists "Users update own field logs" on public.field_logs;
create policy "Users update own field logs" on public.field_logs
  for update using (auth.uid() = agent_id or public.is_admin());

-- 19. PARTY CHAT & DM PHOTO ATTACHMENTS + LINKED FIELD LOGS
alter table public.party_messages add column if not exists image_url text;
alter table public.party_messages add column if not exists log_ref jsonb;

alter table public.direct_messages add column if not exists image_url text;
alter table public.direct_messages add column if not exists log_ref jsonb;

-- 20. ENHANCED PIN REPORTING (LIVE & ARCHIVAL PINS + CATEGORY REASONS)
alter table public.sighting_flags alter column sighting_id drop not null;
alter table public.sighting_flags add column if not exists archival_sighting_id text;
alter table public.sighting_flags add column if not exists reason_category text not null default 'Other';
