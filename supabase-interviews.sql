-- Mock interviews. Run once in the Supabase SQL Editor, after supabase-ai.sql.
-- It does not touch saved sessions or question sets.

create table public.interviews (
  id uuid primary key default gen_random_uuid(),
  user_id text not null, -- Clerk user ID
  target text not null, -- a topic, a role or a job description
  level text not null,
  state jsonb not null, -- questions, answers, private notes and the report
  is_finished boolean not null default false,
  score integer check (score between 0 and 100),
  locked_until timestamptz, -- set while the interviewer is thinking
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_interviews_user_created on public.interviews (user_id, created_at desc);

-- RLS with no policies: only the app's server (secret key) may use this table
alter table public.interviews enable row level security;
revoke all on public.interviews from anon, authenticated;
grant select, insert, update, delete on public.interviews to service_role;

-- Interviews get their own daily limit
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage
  add constraint ai_usage_kind_check check (kind in ('generate', 'feedback', 'interview'));
