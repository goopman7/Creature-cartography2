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

-- ============================================================================
-- v6.1 ADDITIONS: 3/DAY TRIANGULATION QUOTAS, STORAGE BUCKET & SPEED INDEXES
-- ============================================================================

-- 21. TRIANGULATION DAILY QUOTAS & PAID CREDITS
create table if not exists public.triangulation_quotas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_free_used integer not null default 0,
  last_reset_date date not null default current_date,
  paid_credits integer not null default 0,
  is_pro boolean not null default false,
  pro_expires_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_receipts (
  purchase_token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  platform text not null default 'google_play',
  credits_granted integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.triangulation_quotas enable row level security;
alter table public.purchase_receipts enable row level security;

drop policy if exists "Users read own triangulation quota" on public.triangulation_quotas;
create policy "Users read own triangulation quota" on public.triangulation_quotas
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "Users read own receipts" on public.purchase_receipts;
create policy "Users read own receipts" on public.purchase_receipts
  for select using (auth.uid() = user_id or public.is_admin());

-- Read-only quota check (auto-accounts for UTC daily reset without consuming a run)
create or replace function public.get_triangulation_quota()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.triangulation_quotas%rowtype;
  v_used integer := 0;
  v_pro boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object(
      'logged_in', false, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false
    );
  end if;

  select * into v_row from public.triangulation_quotas where user_id = v_uid;
  if not found then
    return jsonb_build_object(
      'logged_in', true, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false
    );
  end if;

  v_used := case when v_row.last_reset_date < current_date then 0 else v_row.daily_free_used end;
  v_pro := v_row.is_pro and (v_row.pro_expires_at is null or v_row.pro_expires_at > now());

  return jsonb_build_object(
    'logged_in', true,
    'free_limit', 3,
    'free_remaining', greatest(0, 3 - v_used),
    'paid_credits', greatest(0, v_row.paid_credits),
    'is_pro', v_pro
  );
end;
$$;

-- Atomic server-side quota enforcement (prevents double-tap & client tampering)
create or replace function public.consume_triangulation_run()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.triangulation_quotas%rowtype;
  v_pro boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object('allowed', false, 'reason', 'login_required', 'free_limit', 3, 'free_remaining', 0, 'paid_credits', 0, 'is_pro', false);
  end if;

  if not public.is_not_banned() then
    return jsonb_build_object('allowed', false, 'reason', 'banned', 'free_limit', 3, 'free_remaining', 0, 'paid_credits', 0, 'is_pro', false);
  end if;

  insert into public.triangulation_quotas (user_id)
  values (v_uid)
  on conflict (user_id) do nothing;

  select * into v_row
  from public.triangulation_quotas
  where user_id = v_uid
  for update;

  if v_row.last_reset_date < current_date then
    v_row.daily_free_used := 0;
    v_row.last_reset_date := current_date;
  end if;

  v_pro := v_row.is_pro and (v_row.pro_expires_at is null or v_row.pro_expires_at > now());

  if v_pro then
    update public.triangulation_quotas
    set daily_free_used = v_row.daily_free_used,
        last_reset_date = v_row.last_reset_date,
        updated_at = now()
    where user_id = v_uid;

    return jsonb_build_object(
      'allowed', true, 'source', 'pro', 'free_limit', 3,
      'free_remaining', greatest(0, 3 - v_row.daily_free_used),
      'paid_credits', v_row.paid_credits, 'is_pro', true
    );
  end if;

  if v_row.daily_free_used < 3 then
    v_row.daily_free_used := v_row.daily_free_used + 1;
    update public.triangulation_quotas
    set daily_free_used = v_row.daily_free_used,
        last_reset_date = v_row.last_reset_date,
        updated_at = now()
    where user_id = v_uid;

    return jsonb_build_object(
      'allowed', true, 'source', 'free', 'free_limit', 3,
      'free_remaining', greatest(0, 3 - v_row.daily_free_used),
      'paid_credits', v_row.paid_credits, 'is_pro', false
    );
  end if;

  if v_row.paid_credits > 0 then
    v_row.paid_credits := v_row.paid_credits - 1;
    update public.triangulation_quotas
    set daily_free_used = v_row.daily_free_used,
        last_reset_date = v_row.last_reset_date,
        paid_credits = v_row.paid_credits,
        updated_at = now()
    where user_id = v_uid;

    return jsonb_build_object(
      'allowed', true, 'source', 'paid_credit', 'free_limit', 3,
      'free_remaining', 0, 'paid_credits', v_row.paid_credits, 'is_pro', false
    );
  end if;

  update public.triangulation_quotas
  set daily_free_used = v_row.daily_free_used,
      last_reset_date = v_row.last_reset_date,
      updated_at = now()
  where user_id = v_uid;

  return jsonb_build_object(
    'allowed', false, 'reason', 'limit_reached', 'free_limit', 3,
    'free_remaining', 0, 'paid_credits', 0, 'is_pro', false
  );
end;
$$;

-- Backend-only purchase fulfillment (called by Edge Function using service_role key)
create or replace function public.grant_triangulation_purchase(
  p_user_id uuid,
  p_product_id text,
  p_purchase_token text,
  p_credits integer default 0,
  p_is_pro boolean default false,
  p_pro_days integer default 32
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.purchase_receipts where purchase_token = p_purchase_token) then
    return jsonb_build_object('status', 'duplicate');
  end if;

  insert into public.purchase_receipts (purchase_token, user_id, product_id, credits_granted)
  values (p_purchase_token, p_user_id, p_product_id, greatest(0, p_credits));

  insert into public.triangulation_quotas (user_id, paid_credits, is_pro, pro_expires_at)
  values (
    p_user_id,
    greatest(0, p_credits),
    p_is_pro,
    case when p_is_pro then now() + make_interval(days => p_pro_days) else null end
  )
  on conflict (user_id) do update set
    paid_credits = public.triangulation_quotas.paid_credits + greatest(0, p_credits),
    is_pro = case when p_is_pro then true else public.triangulation_quotas.is_pro end,
    pro_expires_at = case
      when p_is_pro then greatest(coalesce(public.triangulation_quotas.pro_expires_at, now()), now()) + make_interval(days => p_pro_days)
      else public.triangulation_quotas.pro_expires_at
    end,
    updated_at = now();

  return jsonb_build_object('status', 'granted');
end;
$$;

grant execute on function public.get_triangulation_quota() to anon, authenticated;
grant execute on function public.consume_triangulation_run() to authenticated;
revoke execute on function public.grant_triangulation_purchase(uuid, text, text, integer, boolean, integer) from public, anon, authenticated;
grant execute on function public.grant_triangulation_purchase(uuid, text, text, integer, boolean, integer) to service_role;

-- 22. PUBLIC COMPRESSED PHOTO STORAGE BUCKET ('cc-media')
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cc-media', 'cc-media', true, 2097152, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png'];

drop policy if exists "Public read cc-media" on storage.objects;
create policy "Public read cc-media" on storage.objects
  for select using (bucket_id = 'cc-media');

drop policy if exists "Active users upload own cc-media" on storage.objects;
create policy "Active users upload own cc-media" on storage.objects
  for insert with check (
    bucket_id = 'cc-media'
    and auth.uid() is not null
    and public.is_not_banned()
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "Users delete own cc-media" on storage.objects;
create policy "Users delete own cc-media" on storage.objects
  for delete using (
    bucket_id = 'cc-media'
    and ((storage.foldername(name))[2] = auth.uid()::text or public.is_admin())
  );

-- 23. QUERY PERFORMANCE INDEXES
create index if not exists idx_sightings_category on public.sightings (category);
create index if not exists idx_sightings_agent_id on public.sightings (agent_id);
create index if not exists idx_sightings_created_at on public.sightings (created_at desc);
create index if not exists idx_party_messages_party_created on public.party_messages (party_id, created_at asc);
create index if not exists idx_direct_messages_pair on public.direct_messages (sender_id, recipient_id, created_at asc);
create index if not exists idx_direct_messages_unread on public.direct_messages (recipient_id) where is_read = false;
create index if not exists idx_field_logs_agent_created on public.field_logs (agent_id, created_at asc);
create index if not exists idx_party_members_agent_status on public.party_members (agent_id, status);
create index if not exists idx_community_lexicon_status on public.community_lexicon (status);

-- ============================================================================
-- v6.2 ADDITIONS: HUNTING PARTY THREAD SKINS (PRO CUSTOMIZATION)
-- ============================================================================

alter table public.hunting_parties
  add column if not exists thread_skin text not null default 'default';

create or replace function public.is_active_pro()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.triangulation_quotas
    where user_id = auth.uid()
      and is_pro = true
      and (pro_expires_at is null or pro_expires_at > now())
  );
$$;

-- Enforce that non-Pro / non-Admin accounts default back to 'default' skin cleanly
create or replace function public.enforce_party_skin_entitlement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.thread_skin is null or trim(new.thread_skin) = '' then
    new.thread_skin := 'default';
  end if;

  if new.thread_skin <> 'default' and auth.uid() is not null then
    if not (public.is_active_pro() or public.is_admin()) then
      -- Preserve an already-equipped Pro skin on non-skin edits if desired, otherwise coerce to default
      if tg_op = 'INSERT' or old.thread_skin is distinct from new.thread_skin then
        new.thread_skin := 'default';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_party_skin_entitlement on public.hunting_parties;
create trigger trg_enforce_party_skin_entitlement
  before insert or update on public.hunting_parties
  for each row execute function public.enforce_party_skin_entitlement();

-- ============================================================================
-- v6.3 ADDITIONS: USER BLOCKING, USER REPORTING & IN-APP ACCOUNT DELETION
-- ============================================================================

-- 24. 1-ON-1 USER BLOCKING (Google Play UGC Compliance)
create table if not exists public.blocked_users (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocked_users enable row level security;

drop policy if exists "Users manage own blocked list" on public.blocked_users;
create policy "Users manage own blocked list" on public.blocked_users
  for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create index if not exists idx_blocked_users_blocker on public.blocked_users (blocker_id);
create index if not exists idx_blocked_users_blocked on public.blocked_users (blocked_id);

create or replace function public.is_dm_blocked(p_sender uuid, p_recipient uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.blocked_users
    where (blocker_id = p_recipient and blocked_id = p_sender)
       or (blocker_id = p_sender and blocked_id = p_recipient)
  );
$$;

-- Prevent DMs between blocked users at the database policy level
drop policy if exists "Active users send DMs" on public.direct_messages;
create policy "Active users send DMs" on public.direct_messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_not_banned()
    and not public.is_dm_blocked(sender_id, recipient_id)
  );

-- Allow sighting_flags to also track direct user / DM abuse reports
alter table public.sighting_flags
  add column if not exists reported_user_id uuid references public.profiles(id) on delete set null;

-- 25. IN-APP SELF-SERVICE ACCOUNT DELETION (Google Play Account Deletion Policy)
create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  -- Deleting auth.users cascades cleanly to profiles, sightings, field_logs,
  -- party_members, party_messages, direct_messages, triangulation_quotas, etc.
  delete from auth.users where id = v_uid;
  return true;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================
-- v6.5 ADDITIONS: EDITABLE SIGHTINGS, PRO PULSING PINS & SIGHTING COMMENTS
-- ============================================================================

-- 26. EDITABLE SIGHTINGS + PRO 24H PULSE BROADCAST
alter table public.sightings add column if not exists updated_at timestamptz;
alter table public.sightings add column if not exists pulse_until timestamptz;

drop policy if exists "Authors or admins can update sightings" on public.sightings;
create policy "Authors or admins can update sightings" on public.sightings
  for update using (auth.uid() = agent_id or public.is_admin());

-- Enforce Pro-only pulsing pins server-side (Basic users' pins stay static)
create or replace function public.enforce_sighting_pulse_entitlement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
  end if;

  if new.pulse_until is not null then
    if auth.uid() is not null and not (public.is_active_pro() or public.is_admin()) then
      new.pulse_until := null;
    elsif new.pulse_until > now() + interval '24 hours' then
      new.pulse_until := now() + interval '24 hours';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_sighting_pulse_entitlement on public.sightings;
create trigger trg_enforce_sighting_pulse_entitlement
  before insert or update on public.sightings
  for each row execute function public.enforce_sighting_pulse_entitlement();

-- 27. SIGHTING COMMENTS (LIVE & ARCHIVAL PINS)
create table if not exists public.sighting_comments (
  id uuid primary key default gen_random_uuid(),
  sighting_id uuid references public.sightings(id) on delete cascade,
  archival_sighting_id text,
  agent_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  check (sighting_id is not null or archival_sighting_id is not null)
);

alter table public.sighting_comments enable row level security;

drop policy if exists "Sighting comments readable by everyone" on public.sighting_comments;
create policy "Sighting comments readable by everyone" on public.sighting_comments
  for select using (true);

drop policy if exists "Active users can comment on sightings" on public.sighting_comments;
create policy "Active users can comment on sightings" on public.sighting_comments
  for insert with check (auth.uid() = agent_id and public.is_not_banned());

drop policy if exists "Authors or admins delete sighting comments" on public.sighting_comments;
create policy "Authors or admins delete sighting comments" on public.sighting_comments
  for delete using (auth.uid() = agent_id or public.is_admin());

create index if not exists idx_sighting_comments_live on public.sighting_comments (sighting_id, created_at asc);
create index if not exists idx_sighting_comments_archival on public.sighting_comments (archival_sighting_id, created_at asc);

do $$
begin
  begin
    alter publication supabase_realtime add table public.sighting_comments;
  exception when duplicate_object then
    null;
  end;
end $$;
-- ============================================================================
-- v6.6 ADDITIONS: EVIDENCE TIERS, HUNTING PARTY FIELD BOARD & PRO EXPIRY META
-- ============================================================================

-- 28. EVIDENCE TIER TAGS ON SIGHTINGS
alter table public.sightings
  add column if not exists evidence_type text not null default 'Eyewitness';

create index if not exists idx_sightings_evidence_type
  on public.sightings (evidence_type);

-- 29. HUNTING PARTY SHARED FIELD BOARD / CHECKLIST
create table if not exists public.party_checklist (
  id uuid primary key default gen_random_uuid(),
  party_id uuid not null references public.hunting_parties(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  tag text not null default 'Objective',
  is_done boolean not null default false,
  done_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.party_checklist enable row level security;

drop policy if exists "Party members or admins read field board" on public.party_checklist;
create policy "Party members or admins read field board" on public.party_checklist
  for select using (
    public.is_party_member(party_id)
    or public.is_party_leader(party_id)
    or public.is_admin()
  );

drop policy if exists "Active party members add field board items" on public.party_checklist;
create policy "Active party members add field board items" on public.party_checklist
  for insert with check (
    auth.uid() = author_id
    and public.is_not_banned()
    and (public.is_party_member(party_id) or public.is_party_leader(party_id) or public.is_admin())
  );

drop policy if exists "Active party members update field board items" on public.party_checklist;
create policy "Active party members update field board items" on public.party_checklist
  for update using (
    public.is_not_banned()
    and (public.is_party_member(party_id) or public.is_party_leader(party_id) or public.is_admin())
  );

drop policy if exists "Authors leaders or admins delete field board items" on public.party_checklist;
create policy "Authors leaders or admins delete field board items" on public.party_checklist
  for delete using (
    auth.uid() = author_id
    or public.is_party_leader(party_id)
    or public.is_admin()
  );

create index if not exists idx_party_checklist_party_created
  on public.party_checklist (party_id, created_at asc);

do $$
begin
  begin
    alter publication supabase_realtime add table public.party_checklist;
  exception when duplicate_object then
    null;
  end;
end $$;

-- 30. ENHANCED QUOTA CHECK (INCLUDES pro_expires_at FOR SETTINGS DISPLAY)
create or replace function public.get_triangulation_quota()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.triangulation_quotas%rowtype;
  v_used integer := 0;
  v_pro boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object(
      'logged_in', false, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false, 'pro_expires_at', null
    );
  end if;

  select * into v_row from public.triangulation_quotas where user_id = v_uid;
  if not found then
    return jsonb_build_object(
      'logged_in', true, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false, 'pro_expires_at', null
    );
  end if;

  v_used := case when v_row.last_reset_date < current_date then 0 else v_row.daily_free_used end;
  v_pro := v_row.is_pro and (v_row.pro_expires_at is null or v_row.pro_expires_at > now());

  return jsonb_build_object(
    'logged_in', true,
    'free_limit', 3,
    'free_remaining', greatest(0, 3 - v_used),
    'paid_credits', greatest(0, v_row.paid_credits),
    'is_pro', v_pro,
    'pro_expires_at', case when v_pro then v_row.pro_expires_at else null end
  );
end;
$$;

grant execute on function public.get_triangulation_quota() to anon, authenticated;
-- ============================================================================
-- v6.7 ADDITIONS: PRIVATE PARTY INVITE CODES, ANTI-SPAM RATE LIMITS,
-- AUTO-HIDE FLAGGED PINS, PUBLIC PRO BADGE, SUBSCRIPTION RENEWALS & SPOTLIGHTS
-- ============================================================================

-- 31. PRIVATE PARTY INVITE CODES (NEVER LEAKED TO NON-LEADERS OVER NETWORK)
create table if not exists public.party_secrets (
  party_id uuid primary key references public.hunting_parties(id) on delete cascade,
  invite_code text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.party_secrets enable row level security;

drop policy if exists "Leaders or admins manage party secrets" on public.party_secrets;
create policy "Leaders or admins manage party secrets" on public.party_secrets
  for all
  using (public.is_party_leader(party_id) or public.is_admin())
  with check (public.is_party_leader(party_id) or public.is_admin());

-- Migrate existing invite codes out of public hunting_parties rows into party_secrets
insert into public.party_secrets (party_id, invite_code)
select id, trim(invite_code)
from public.hunting_parties
where coalesce(trim(invite_code), '') <> ''
on conflict (party_id) do update
  set invite_code = excluded.invite_code, updated_at = now();

update public.hunting_parties
set invite_code = ''
where coalesce(invite_code, '') <> '';

-- Server-side invite code verification checking private party_secrets table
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
    select 1
    from public.hunting_parties hp
    left join public.party_secrets ps on ps.party_id = hp.id
    where hp.id = p_party_id
      and (
        hp.invite_only = false
        or (
          coalesce(nullif(trim(ps.invite_code), ''), nullif(trim(hp.invite_code), ''), '') <> ''
          and upper(coalesce(nullif(trim(ps.invite_code), ''), nullif(trim(hp.invite_code), ''))) = upper(trim(coalesce(p_code, '')))
        )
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

-- 32. DATABASE ANTI-SPAM / FLOOD RATE LIMITS (ADMINS EXEMPT)
create or replace function public.enforce_sightings_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    select count(*) into recent_count
    from public.sightings
    where agent_id = new.agent_id
      and created_at > now() - interval '1 hour';
    if recent_count >= 5 then
      raise exception 'Rate limit reached: You can submit up to 5 sightings per hour to prevent map spam.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_sightings_rate_limit on public.sightings;
create trigger trg_enforce_sightings_rate_limit
  before insert on public.sightings
  for each row execute function public.enforce_sightings_rate_limit();

create or replace function public.enforce_comments_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    select count(*) into recent_count
    from public.sighting_comments
    where agent_id = new.agent_id
      and created_at > now() - interval '1 hour';
    if recent_count >= 15 then
      raise exception 'Rate limit reached: Please wait a few minutes before posting more comments (max 15/hour).';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_comments_rate_limit on public.sighting_comments;
create trigger trg_enforce_comments_rate_limit
  before insert on public.sighting_comments
  for each row execute function public.enforce_comments_rate_limit();

create or replace function public.enforce_party_messages_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  if auth.uid() is not null and not public.is_admin() then
    select count(*) into recent_count
    from public.party_messages
    where agent_id = new.agent_id
      and created_at > now() - interval '10 minutes';
    if recent_count >= 40 then
      raise exception 'Rate limit reached: Slow down slightly before sending more squad messages.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_party_messages_rate_limit on public.party_messages;
create trigger trg_enforce_party_messages_rate_limit
  before insert on public.party_messages
  for each row execute function public.enforce_party_messages_rate_limit();

-- 33. AUTO-HIDE FLAGGED SIGHTINGS (3+ DISTINCT REPORTERS HIDE PIN UNTIL ADMIN REVIEW)
alter table public.sightings add column if not exists is_hidden boolean not null default false;
alter table public.sightings add column if not exists flag_count integer not null default 0;

create index if not exists idx_sightings_is_hidden on public.sightings (is_hidden);

drop policy if exists "Sightings readable by everyone" on public.sightings;
create policy "Sightings readable by everyone" on public.sightings
  for select using (
    coalesce(is_hidden, false) = false
    or auth.uid() = agent_id
    or public.is_admin()
  );

create or replace function public.sync_sighting_flag_autohide()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sid uuid;
  v_distinct integer;
begin
  v_sid := coalesce(new.sighting_id, old.sighting_id);
  if v_sid is null then
    return null;
  end if;

  select count(distinct reporter_id) into v_distinct
  from public.sighting_flags
  where sighting_id = v_sid;

  update public.sightings
  set
    flag_count = v_distinct,
    is_hidden = case when v_distinct >= 3 then true else is_hidden end
  where id = v_sid;

  return null;
end;
$$;

drop trigger if exists trg_sync_sighting_flag_autohide on public.sighting_flags;
create trigger trg_sync_sighting_flag_autohide
  after insert or delete on public.sighting_flags
  for each row execute function public.sync_sighting_flag_autohide();

-- Prevent non-admins from unhiding their own auto-hidden pin
create or replace function public.protect_sighting_moderation_cols()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_hidden := old.is_hidden;
    new.flag_count := old.flag_count;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_sighting_moderation_cols on public.sightings;
create trigger trg_protect_sighting_moderation_cols
  before update on public.sightings
  for each row execute function public.protect_sighting_moderation_cols();

-- 34. PUBLIC PRO FLAIR BADGE + SUBSCRIPTION AUTO-RENEWAL SUPPORT
alter table public.profiles add column if not exists is_pro_badge boolean not null default false;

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
    new.is_pro_badge := old.is_pro_badge;
  end if;
  return new;
end;
$$;

create or replace function public.sync_profile_pro_badge()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_active boolean := false;
begin
  v_uid := coalesce(new.user_id, old.user_id);
  if tg_op <> 'DELETE' then
    v_active := coalesce(new.is_pro, false) and (new.pro_expires_at is null or new.pro_expires_at > now());
  end if;
  update public.profiles set is_pro_badge = v_active where id = v_uid;
  return null;
end;
$$;

drop trigger if exists trg_sync_profile_pro_badge on public.triangulation_quotas;
create trigger trg_sync_profile_pro_badge
  after insert or update or delete on public.triangulation_quotas
  for each row execute function public.sync_profile_pro_badge();

-- Backfill existing active Pro accounts
update public.profiles p
set is_pro_badge = exists (
  select 1 from public.triangulation_quotas tq
  where tq.user_id = p.id
    and tq.is_pro = true
    and (tq.pro_expires_at is null or tq.pro_expires_at > now())
);

-- Keep profiles.is_pro_badge accurate when reading quota (clears expired badges automatically)
create or replace function public.get_triangulation_quota()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.triangulation_quotas%rowtype;
  v_used integer := 0;
  v_pro boolean := false;
begin
  if v_uid is null then
    return jsonb_build_object(
      'logged_in', false, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false, 'pro_expires_at', null
    );
  end if;

  select * into v_row from public.triangulation_quotas where user_id = v_uid;
  if not found then
    return jsonb_build_object(
      'logged_in', true, 'free_limit', 3, 'free_remaining', 3, 'paid_credits', 0, 'is_pro', false, 'pro_expires_at', null
    );
  end if;

  v_used := case when v_row.last_reset_date < current_date then 0 else v_row.daily_free_used end;
  v_pro := v_row.is_pro and (v_row.pro_expires_at is null or v_row.pro_expires_at > now());

  update public.profiles
  set is_pro_badge = v_pro
  where id = v_uid and is_pro_badge is distinct from v_pro;

  return jsonb_build_object(
    'logged_in', true,
    'free_limit', 3,
    'free_remaining', greatest(0, 3 - v_used),
    'paid_credits', greatest(0, v_row.paid_credits),
    'is_pro', v_pro,
    'pro_expires_at', case when v_pro then v_row.pro_expires_at else null end
  );
end;
$$;

-- Upgraded purchase fulfillment: handles recurring Play Subscription renewals cleanly
-- (same purchase_token with newer expiry) while still blocking duplicate consumable credits!
create or replace function public.grant_triangulation_purchase(
  p_user_id uuid,
  p_product_id text,
  p_purchase_token text,
  p_credits integer default 0,
  p_is_pro boolean default false,
  p_pro_days integer default 32,
  p_pro_expires_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_exists boolean;
  v_target_expiry timestamptz;
begin
  select exists (select 1 from public.purchase_receipts where purchase_token = p_purchase_token)
  into v_exists;

  -- Consumable credit packs: strict one-time idempotency
  if v_exists and not p_is_pro then
    return jsonb_build_object('status', 'duplicate');
  end if;

  v_target_expiry := case
    when p_is_pro then coalesce(p_pro_expires_at, now() + make_interval(days => p_pro_days))
    else null
  end;

  if not v_exists then
    insert into public.purchase_receipts (purchase_token, user_id, product_id, credits_granted)
    values (p_purchase_token, p_user_id, p_product_id, greatest(0, p_credits));
  end if;

  insert into public.triangulation_quotas (user_id, paid_credits, is_pro, pro_expires_at)
  values (
    p_user_id,
    case when v_exists then 0 else greatest(0, p_credits) end,
    p_is_pro,
    v_target_expiry
  )
  on conflict (user_id) do update set
    paid_credits = public.triangulation_quotas.paid_credits + (case when v_exists then 0 else greatest(0, p_credits) end),
    is_pro = case when p_is_pro then true else public.triangulation_quotas.is_pro end,
    pro_expires_at = case
      when p_is_pro then greatest(coalesce(public.triangulation_quotas.pro_expires_at, now()), v_target_expiry)
      else public.triangulation_quotas.pro_expires_at
    end,
    updated_at = now();

  return jsonb_build_object('status', case when v_exists and p_is_pro then 'renewed' else 'granted' end);
end;
$$;

grant execute on function public.get_triangulation_quota() to anon, authenticated;
revoke execute on function public.grant_triangulation_purchase(uuid, text, text, integer, boolean, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.grant_triangulation_purchase(uuid, text, text, integer, boolean, integer, timestamptz) to service_role;

-- 35. CLOUD-DRIVEN WEEKLY REGIONAL SPOTLIGHT BANNER (ADMIN-EDITABLE LIVE)
create table if not exists public.app_spotlights (
  id text primary key default 'current',
  eyebrow text not null default '🌟 Weekly Regional Spotlight',
  title text not null,
  body text not null,
  category text not null default 'all',
  lat double precision not null default 34.7393,
  lng double precision not null default -83.3935,
  zoom integer not null default 7,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.app_spotlights enable row level security;

drop policy if exists "Spotlights readable by everyone" on public.app_spotlights;
create policy "Spotlights readable by everyone" on public.app_spotlights
  for select using (true);

drop policy if exists "Admins manage spotlights" on public.app_spotlights;
create policy "Admins manage spotlights" on public.app_spotlights
  for all using (public.is_admin()) with check (public.is_admin());

insert into public.app_spotlights (id, eyebrow, title, body, category, lat, lng, zoom, is_active)
values (
  'current',
  '🌟 Weekly Regional Spotlight',
  'Appalachian Ridge & Georgia Piedmont Watch',
  'Log verified public-land sightings, corroborate regional reports, or team up with a local Hunting Party across Tallulah Gorge, Cohutta Wilderness, Chickamauga, and the Blue Ridge corridor.',
  'all',
  34.7393,
  -83.3935,
  7,
  true
)
on conflict (id) do nothing;

do $$
begin
  begin
    alter publication supabase_realtime add table public.app_spotlights;
  exception when duplicate_object then
    null;
  end;
end $$;
