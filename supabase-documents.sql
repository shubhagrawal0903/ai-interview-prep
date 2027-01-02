-- Notes that users upload, searchable by meaning. Run once in the Supabase SQL
-- Editor, after supabase-interviews.sql. It does not touch existing data.

create extension if not exists vector with schema extensions;

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id text not null, -- Clerk user ID
  name text not null,
  page_count integer not null,
  created_at timestamptz not null default now()
);

create index idx_documents_user_created on public.documents (user_id, created_at desc);

-- Short passages. Each one comes from a single page, so it can be cited exactly.
create table public.document_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references public.documents (id) on delete cascade,
  page integer not null,
  content text not null,
  embedding extensions.vector(768) not null -- gemini-embedding-001
);

-- A document has a few hundred chunks at most, so comparing all of them is fast
-- and exact. A vector index would only help with one search over all documents.
create index idx_document_chunks_document on public.document_chunks (document_id);

-- RLS with no policies: only the app's server (secret key) may use these tables
alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;
revoke all on public.documents, public.document_chunks from anon, authenticated;
grant select, insert, update, delete on public.documents, public.document_chunks to service_role;

-- The passages of one document that are closest in meaning to the query.
create function public.match_document_chunks(
  p_user_id text,
  p_document_id uuid,
  p_embedding extensions.vector(768),
  p_count integer
)
returns table (page integer, content text, similarity double precision)
language sql
stable
set search_path = ''
as $$
  select
    chunk.page,
    chunk.content,
    1 - (chunk.embedding operator(extensions.<=>) p_embedding)
  from public.document_chunks as chunk
  join public.documents as document on document.id = chunk.document_id
  where document.id = p_document_id and document.user_id = p_user_id
  order by chunk.embedding operator(extensions.<=>) p_embedding
  limit p_count;
$$;

revoke execute on function public.match_document_chunks(text, uuid, extensions.vector, integer)
  from public, anon, authenticated;
grant execute on function public.match_document_chunks(text, uuid, extensions.vector, integer) to service_role;

-- Uploads get their own daily limit
alter table public.ai_usage drop constraint ai_usage_kind_check;
alter table public.ai_usage
  add constraint ai_usage_kind_check check (kind in ('generate', 'feedback', 'interview', 'document'));
