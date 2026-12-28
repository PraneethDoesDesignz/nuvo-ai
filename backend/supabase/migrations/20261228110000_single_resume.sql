drop function public.save_resume(text, text, text, text);
drop index public.resume_one_current_per_track;
alter table public.resume drop column track;

create unique index resume_one_current on public.resume (user_id)
  where is_current and base_resume_id is null;

-- One transaction, so a failed save never leaves the user without a current resume.
create function public.save_resume(file_path text, file_name text, parsed_text text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  previous uuid;
  saved uuid;
begin
  update public.resume r set is_current = false
    where r.user_id = (select auth.uid()) and r.is_current and r.base_resume_id is null
    returning r.id into previous;
  insert into public.resume (file_path, file_name, parsed_text, previous_version_id)
    values (save_resume.file_path, save_resume.file_name, save_resume.parsed_text, previous)
    returning id into saved;
  return saved;
end $$;
revoke execute on function public.save_resume from public, anon;
grant execute on function public.save_resume to authenticated;
