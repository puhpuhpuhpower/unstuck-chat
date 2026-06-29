-- ============================================================
-- UNSTUCK CHAT PLATFORM - DATABASE SCHEMA
-- Paste this entire file into Supabase SQL Editor and click Run
-- ============================================================

-- 1. PROFILES TABLE
-- Stores all users: students (anonymous), coaches, and any admin
create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  role text not null default 'student', -- 'student' | 'coach'
  is_available boolean default false,   -- coaches toggle this
  created_at timestamptz default now()
);

-- 2. SESSIONS TABLE
-- One row per coaching conversation
create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references profiles(id) on delete cascade,
  coach_id uuid references profiles(id) on delete cascade,
  status text not null default 'active', -- 'waiting' | 'active' | 'ended'
  created_at timestamptz default now(),
  ended_at timestamptz
);

-- 3. MESSAGES TABLE
-- Every chat message lives here
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade,
  sender_id uuid references profiles(id) on delete cascade,
  content text not null,
  sent_at timestamptz default now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- This is what keeps conversations private to the two people in them
-- ============================================================

alter table profiles enable row level security;
alter table sessions enable row level security;
alter table messages enable row level security;

-- PROFILES: anyone can read profiles (just username + role, no sensitive data)
create policy "profiles_read_all" on profiles
  for select using (true);

-- PROFILES: users can only update their own profile
create policy "profiles_update_own" on profiles
  for update using (auth.uid() = id);

-- PROFILES: anyone can insert (sign up)
create policy "profiles_insert" on profiles
  for insert with check (true);

-- SESSIONS: only the student or coach in that session can see it
create policy "sessions_own_only" on sessions
  for select using (
    auth.uid() = student_id or auth.uid() = coach_id
  );

-- SESSIONS: students can create sessions
create policy "sessions_insert" on sessions
  for insert with check (auth.uid() = student_id);

-- SESSIONS: participants can update (e.g. end the session)
create policy "sessions_update_own" on sessions
  for update using (
    auth.uid() = student_id or auth.uid() = coach_id
  );

-- MESSAGES: only participants in the session can see messages
create policy "messages_session_only" on messages
  for select using (
    exists (
      select 1 from sessions s
      where s.id = messages.session_id
      and (s.student_id = auth.uid() or s.coach_id = auth.uid())
    )
  );

-- MESSAGES: participants can send messages
create policy "messages_insert" on messages
  for insert with check (
    exists (
      select 1 from sessions s
      where s.id = session_id
      and (s.student_id = auth.uid() or s.coach_id = auth.uid())
    )
  );

-- ============================================================
-- REALTIME
-- Enable live message delivery for the messages table
-- ============================================================
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table sessions;
alter publication supabase_realtime add table profiles;

-- ============================================================
-- DONE
-- Your database is ready. Now copy .env.example to .env
-- and fill in your Supabase URL and anon key.
-- ============================================================
