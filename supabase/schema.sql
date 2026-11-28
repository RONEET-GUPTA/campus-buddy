-- Campus Portal & EveCall PostgreSQL / Supabase Schema
-- Run in Supabase SQL Editor. Enforces Row Level Security (RLS) across all tables.

create extension if not exists "pgcrypto";

-- 1. User Profiles (Student & Staff)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  full_name text not null,
  role text not null check (role in ('student', 'staff')),
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- 2. Site Branding Settings
create table if not exists public.site_settings (
  id text primary key default 'default',
  site_name text not null default 'Campus Buddy',
  tagline text not null default 'Lets do it',
  updated_at timestamptz not null default now()
);

-- 3. Courses & Attendance
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null,
  title text not null,
  instructor text,
  schedule text,
  room text,
  attended_classes integer not null default 0 check (attended_classes >= 0),
  total_classes integer not null default 0 check (total_classes >= 0),
  created_at timestamptz not null default now()
);

-- 4. ClassWork Deliverables / Tasks
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_code text not null,
  title text not null,
  due_date date,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. EveCall Events & Notices
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null check (category in ('state', 'holiday', 'classes', 'club')),
  event_date date not null,
  event_time text,
  location text,
  organizer text,
  link_url text,
  description text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.event_pins (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  bookmarked boolean not null default false,
  on_radar boolean not null default false,
  primary key (user_id, event_id)
);

-- 6. Got It (Lost & Found Items + Claims)
create table if not exists public.lost_found_items (
  id uuid primary key default gen_random_uuid(),
  posted_by uuid not null references public.profiles(id) on delete cascade,
  item_type text not null check (item_type in ('lost', 'found')),
  category text not null,
  title text not null,
  public_summary text not null,
  hidden_traits text not null,
  location text not null,
  event_date date not null,
  status text not null default 'open' check (status in ('open', 'pending_review', 'resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.lost_found_claims (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.lost_found_items(id) on delete cascade,
  claimant_id uuid not null references public.profiles(id) on delete cascade,
  claim_description text not null,
  match_score integer not null default 0,
  decision text not null check (decision in ('matched', 'needs_review', 'rejected')),
  decision_reason text not null,
  staff_status text not null default 'pending' check (staff_status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.courses enable row level security;
alter table public.tasks enable row level security;
alter table public.events enable row level security;
alter table public.event_pins enable row level security;
alter table public.lost_found_items enable row level security;
alter table public.lost_found_claims enable row level security;

-- RLS Policies
create policy "Users view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "Authenticated users read site settings" on public.site_settings
  for select using (auth.role() = 'authenticated');

create policy "Users manage own courses" on public.courses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users manage own tasks" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users read events" on public.events
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users insert own events" on public.events
  for insert with check (auth.uid() = created_by);

create policy "Creators or staff update/delete events" on public.events
  for all using (
    auth.uid() = created_by or
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'staff')
  );

create policy "Users manage own event pins" on public.event_pins
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users view public lost_found_items" on public.lost_found_items
  for select using (auth.role() = 'authenticated');

create policy "Authenticated users create lost_found_items" on public.lost_found_items
  for insert with check (auth.uid() = posted_by);

create policy "Claimants see own claims and staff see all" on public.lost_found_claims
  for select using (
    auth.uid() = claimant_id or
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'staff')
  );

create policy "Claimants create claims" on public.lost_found_claims
  for insert with check (auth.uid() = claimant_id);

create policy "Staff update claims" on public.lost_found_claims
  for update using (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'staff')
  );
