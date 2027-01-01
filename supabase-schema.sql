-- Run once in the Supabase SQL Editor of a new project.
-- Only the app's server (secret key) may access this table. Browsers never
-- query it directly: src/app/api/sessions/route.ts filters by Clerk user ID.

create table public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  topic text not null,
  session_data jsonb not null,
  user_id text not null, -- Clerk user ID
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_interview_sessions_user_created
  on public.interview_sessions (user_id, created_at desc);

-- RLS with no policies: the publishable key can neither read nor write.
alter table public.interview_sessions enable row level security;

revoke all on public.interview_sessions from anon, authenticated;
grant select, insert, update, delete on public.interview_sessions to service_role;
