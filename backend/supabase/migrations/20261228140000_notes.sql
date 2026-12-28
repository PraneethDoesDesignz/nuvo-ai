-- The owner's own interview prep notes.
create table public.note (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default '',
  body text not null default '',
  pinned boolean not null default false,
  -- Lower comes first. A moved note takes a value between its new neighbours.
  position double precision not null default 0,
  created_at timestamptz not null default now()
);
create index on public.note (user_id);

alter table public.note enable row level security;
revoke all on public.note from public, anon, authenticated;
grant select, insert, update, delete on public.note to authenticated;

create policy "owner with mfa" on public.note for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2')
  with check (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');
