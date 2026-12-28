insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

create policy "resume files: owner with mfa reads" on storage.objects for select to authenticated
  using (bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'aal') = 'aal2');

create policy "resume files: owner with mfa adds" on storage.objects for insert to authenticated
  with check (bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'aal') = 'aal2');

create policy "resume files: owner with mfa deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'resumes'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select auth.jwt() ->> 'aal') = 'aal2');

alter table public.resume add column file_name text;

create unique index resume_one_current_per_track on public.resume (user_id, track)
  where is_current and base_resume_id is null;

-- One transaction, so a failed save never leaves a track without a current resume.
create function public.save_resume(track text, file_path text, file_name text, parsed_text text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  previous uuid;
  saved uuid;
begin
  update public.resume r set is_current = false
    where r.user_id = (select auth.uid()) and r.track = save_resume.track
      and r.is_current and r.base_resume_id is null
    returning r.id into previous;
  insert into public.resume (track, file_path, file_name, parsed_text, previous_version_id)
    values (save_resume.track, save_resume.file_path, save_resume.file_name,
      save_resume.parsed_text, previous)
    returning id into saved;
  return saved;
end $$;
revoke execute on function public.save_resume from public, anon;
grant execute on function public.save_resume to authenticated;
