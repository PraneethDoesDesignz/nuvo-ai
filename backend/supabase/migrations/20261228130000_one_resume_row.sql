-- Saves now update the resume in place. Results from checked older rows move into the
-- current row, so scores stay steady, then the older rows go.
update public.resume c
  set content = coalesce(c.content, '{}') || jsonb_build_object(
    'earlier', old.versions || coalesce(c.content -> 'earlier', '[]'))
  from (
    select user_id, jsonb_agg(jsonb_build_object(
      'text', parsed_text,
      'labels', content -> 'labels',
      'edits', coalesce(content #> '{rewrite,edits}', '[]')) order by created_at) as versions
    from (
      select *, row_number() over (partition by user_id order by created_at desc) as age
      from public.resume
      where not is_current and base_resume_id is null and content ->> 'confirmed' = 'true'
    ) checked
    where age <= 10
    group by user_id
  ) old
  where c.user_id = old.user_id and c.is_current and c.base_resume_id is null;

delete from public.resume where not is_current and base_resume_id is null;

drop function if exists public.save_resume(text, text, text);
alter table public.resume drop column if exists previous_version_id;
