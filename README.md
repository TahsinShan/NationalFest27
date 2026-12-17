# EventOps Hub — Event Task & Volunteer Management System

A full-stack, mobile-responsive event operations and task management web application built with **Next.js (App Router)**, **Supabase (Auth, PostgreSQL, Row Level Security)**, **Tailwind CSS**, and **shadcn/ui**.

Designed for multi-team events, conferences, and festivals where global organizers manage teams, team leads assign tasks, and volunteers update task progress in real time from desktop or mobile devices.

---

## Tech Stack

| Layer                  | Technology                                                    |
| :--------------------- | :------------------------------------------------------------ |
| **Framework**          | Next.js (App Router, TypeScript, no `src/` directory)         |
| **Backend & Database** | Supabase (PostgreSQL, Supabase Auth, Row Level Security)      |
| **Styling & UI**       | Tailwind CSS v4, shadcn/ui (Base UI primitives), Lucide React |
| **Deployment**         | Vercel                                                        |

---

## Core Features & Permission Model

### 1. Authentication & User Management

- **Unlimited Instant Signups (`/api/signup`):** Uses a server-side Supabase Admin client (`SUPABASE_SERVICE_ROLE_KEY`) with `email_confirm: true` to register users with Name, Email, Phone, and Password without hitting Supabase's built-in email rate limits.
- **Automatic Profile Sync:** A PostgreSQL trigger (`on_auth_user_created`) automatically copies new `auth.users` records into `public.profiles`.
- **Global Admin Promotion & Removal:** Global Admins (`is_admin = true`) can promote or demote other admins or permanently delete user accounts (`/api/delete-user`), cascading cleanly across `profiles` and `team_members`.

### 2. Teams & Dynamic Role Assignment

- **Configurable Team Structure:** Global Admins create event teams and configure a changeable `max_asst_leads` cap per team (default: `2`).
- **Hierarchical Team Roles:** Each team supports three roles stored in `public.team_members`:
  - `lead` (**Team Lead**): Strictly 1 per team.
  - `asst_lead` (**Assistant Team Lead**): Up to `max_asst_leads` per team (adjustable via `+` / `-` controls).
  - `volunteer` (**Volunteer**): Unlimited members per team.
- **Searchable User Picker:** Quickly find and assign or update member roles by name, email, or phone number.

### 3. Task Management & Scoped Status Updates

- **Creation & Deletion:** Restricted to Global Admins (any team) and Team Leads / Assistant Team Leads (within their assigned teams only).
- **Rich Task Metadata:** Supports title, instructions/notes, priority (`low`, `medium`, `high`), due time, and optional assignee (`assigned_to`, or left open to anyone on the team).
- **Scoped Status Updates (`todo` → `in_progress` → `done`):** Restricted strictly to Global Admins and members belonging to that task's team. Users outside a task's team see a read-only status badge.
- **Task Filtering:** Filter views by **All Tasks**, **My Teams**, and **Assigned to Me**.

### 4. Event-Wide Announcements

- **Admin Broadcasts:** Global Admins can broadcast and delete event-wide announcements.
- **Live Feed:** All authenticated users can read the announcements feed with author attribution and timestamps.

### 5. Mobile-First Responsive UI

- Responsive header, 2×2 KPI summary cards, horizontally scrollable mobile tab bar, and an adaptive **User Directory** (card layout with tap-to-call `tel:` and `mailto:` links on mobile; full data table on desktop).

---

## Database Schema & Security (Supabase PostgreSQL)

All tables have **Row Level Security (RLS)** enabled. Run the following SQL in your **Supabase SQL Editor** to reproduce the exact database schema, triggers, and security policies:

```sql
-- ==========================================
-- 1. TABLES
-- ==========================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  name text not null,
  email text not null,
  phone text,
  is_admin boolean default false not null,
  created_at timestamptz default now()
);

create table public.teams (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  max_asst_leads int default 2 not null,
  created_at timestamptz default now()
);

create table public.team_members (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references public.teams on delete cascade not null,
  user_id uuid references public.profiles on delete cascade not null,
  role text check (role in ('lead', 'asst_lead', 'volunteer')) not null,
  unique(team_id, user_id)
);

create table public.tasks (
  id uuid default gen_random_uuid() primary key,
  team_id uuid references public.teams on delete cascade not null,
  title text not null,
  description text,
  priority text check (priority in ('low', 'medium', 'high')) default 'medium' not null,
  due_time text,
  assigned_to uuid references public.profiles on delete set null,
  status text check (status in ('todo', 'in_progress', 'done')) default 'todo' not null,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz default now()
);

create table public.announcements (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  content text not null,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz default now()
);

-- ==========================================
-- 2. AUTO-SIGNUP TRIGGER
-- ==========================================
create or replace function public.handle_new_user()
returns trigger as \[ begin insert into public.profiles (id, name, email, phone, is_admin) values ( new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), new.email, new.raw_user_meta_data->>'phone', false ); return new; end; \] language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ==========================================
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================
alter table public.profiles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.tasks enable row level security;
alter table public.announcements enable row level security;

create or replace function public.is_admin()
returns boolean as \[select exists ( select 1 from public.profiles where id = auth.uid() and is_admin = true );\] language sql security definer;

-- Profiles
create policy "View profiles" on public.profiles for select to authenticated using (true);
create policy "Admin update profiles" on public.profiles for update to authenticated using (public.is_admin());

-- Teams
create policy "View teams" on public.teams for select to authenticated using (true);
create policy "Admin manage teams" on public.teams for all to authenticated using (public.is_admin());

-- Team Members
create policy "View team members" on public.team_members for select to authenticated using (true);
create policy "Admin manage team members" on public.team_members for all to authenticated using (public.is_admin());

-- Announcements
create policy "View announcements" on public.announcements for select to authenticated using (true);
create policy "Admin manage announcements" on public.announcements for all to authenticated using (public.is_admin());

-- Tasks
create policy "View tasks" on public.tasks for select to authenticated using (true);

create policy "Leads and admins create tasks" on public.tasks for insert to authenticated
with check (
  public.is_admin() or exists (
    select 1 from public.team_members
    where team_id = tasks.team_id
      and user_id = auth.uid()
      and role in ('lead', 'asst_lead')
  )
);

create policy "Team members and admins update tasks" on public.tasks for update to authenticated
using (
  public.is_admin() or exists (
    select 1 from public.team_members
    where team_id = tasks.team_id
      and user_id = auth.uid()
  )
)
with check (
  public.is_admin() or exists (
    select 1 from public.team_members
    where team_id = tasks.team_id
      and user_id = auth.uid()
  )
);

create policy "Leads and admins delete tasks" on public.tasks for delete to authenticated
using (
  public.is_admin() or exists (
    select 1 from public.team_members
    where team_id = tasks.team_id
      and user_id = auth.uid()
      and role in ('lead', 'asst_lead')
  )
);
```
