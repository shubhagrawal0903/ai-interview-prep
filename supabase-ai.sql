-- Question cache and daily AI limit. Run once in the Supabase SQL Editor, after
-- supabase-schema.sql. It only adds new objects and does not touch saved sessions.

-- Question sets that Gemini has written, shared by everyone who picks the topic
create table public.question_sets (
  id uuid primary key default gen_random_uuid(),
  topic_key text not null, -- the topic in lower case with single spaces
  questions jsonb not null,
  created_at timestamptz not null default now()
);

create index idx_question_sets_topic on public.question_sets (topic_key, created_at);

alter table public.question_sets enable row level security;
revoke all on public.question_sets from anon, authenticated;
grant select, insert, update, delete on public.question_sets to service_role;

-- How many AI requests each user made per day
create table public.ai_usage (
  user_id text not null, -- Clerk user ID
  day date not null default (now() at time zone 'utc')::date,
  kind text not null check (kind in ('generate', 'feedback')),
  used integer not null default 1,
  primary key (user_id, day, kind)
);

-- RLS with no policies: only the app's server (secret key) may use this table
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select, insert, update, delete on public.ai_usage to service_role;

-- Counts one request. Returns true, or null when the limit is already used up.
-- A single statement, so parallel requests cannot slip past the limit.
create function public.use_ai_quota(p_user_id text, p_kind text, p_limit integer)
returns boolean
language sql
set search_path = ''
as $$
  insert into public.ai_usage as usage (user_id, kind)
  values (p_user_id, p_kind)
  on conflict (user_id, day, kind) do update
    set used = usage.used + 1
    where usage.used < p_limit
  returning true;
$$;

revoke execute on function public.use_ai_quota(text, text, integer) from public, anon, authenticated;
grant execute on function public.use_ai_quota(text, text, integer) to service_role;
