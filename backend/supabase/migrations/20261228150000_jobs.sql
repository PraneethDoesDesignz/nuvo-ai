-- Jobs the owner saved or applied to. A copy, because the job post can disappear.
create table public.job (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Where a found job came from, so the same one is not saved twice.
  source_id text,
  title text not null default '',
  company text not null default '',
  place text not null default '',
  salary text not null default '',
  link text not null default '',
  stage text not null default 'Saved' check (
    stage in ('Saved', 'Applied', 'Screening', 'Interview', 'Offer', 'Closed')
  ),
  applied_on date,
  next_step text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, source_id)
);

alter table public.job enable row level security;
revoke all on public.job from public, anon, authenticated;
grant select, insert, update, delete on public.job to authenticated;

create policy "owner with mfa" on public.job for all to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2')
  with check (user_id = (select auth.uid()) and (select auth.jwt() ->> 'aal') = 'aal2');
