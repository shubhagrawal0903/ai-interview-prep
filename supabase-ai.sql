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
