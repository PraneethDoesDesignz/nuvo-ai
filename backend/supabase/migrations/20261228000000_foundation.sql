-- Personal tables: only the signed-in owner, and only after MFA (aal2).
create table public.resume (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  track text not null check (track in ('developer', 'designer')),
  file_path text,
  parsed_text text,
  content jsonb,
  score smallint check (score between 0 and 100),
  scorer_version text,
  base_resume_id uuid references public.resume (id) on delete set null,
  previous_version_id uuid references public.resume (id) on delete set null,
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.resume (user_id);

-- Shared tables: no personal data. The collector writes; the app only reads.
create table public.source_run (
  id bigint generated always as identity primary key,
  source text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'failed')),
  fetched integer not null default 0,
  saved integer not null default 0,
  rejected integer not null default 0,
  error text
);

alter table public.resume enable row level security;
alter table public.source_run enable row level security;

-- Do not depend on the project's dashboard setting for default access.
revoke all on public.resume, public.source_run from public, anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

grant select, insert, update, delete on public.resume to authenticated;
grant select on public.source_run to authenticated;

create policy "owner with mfa" on public.resume for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2')
  with check (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');

create policy "signed in with mfa" on public.source_run for select to authenticated
  using ((select auth.jwt() ->> 'aal') = 'aal2');

-- Cannot log in until a password is set by hand; the password never goes in the repository.
create role collector nologin;
grant usage on schema public to collector;
grant select, insert, update on public.source_run to collector;
create policy "collector writes" on public.source_run for all to collector
  using (true) with check (true);
