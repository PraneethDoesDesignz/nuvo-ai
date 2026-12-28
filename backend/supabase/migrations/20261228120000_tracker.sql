-- People the owner has contacted or plans to. Personal, so the same rules as resume.
create table public.contact (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Where a saved founder came from, so the same one is not added twice.
  source_id text,
  name text not null default '',
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  link text not null default '',
  status text not null default 'To Contact' check (
    status in ('To Contact', 'Contacted', 'Replied', 'In Conversation', 'No Response', 'Closed')
  ),
  contacted_on date,
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, source_id)
);

alter table public.contact enable row level security;
revoke all on public.contact from public, anon, authenticated;
grant select, insert, update, delete on public.contact to authenticated;

create policy "owner with mfa" on public.contact for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2')
  with check (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');
