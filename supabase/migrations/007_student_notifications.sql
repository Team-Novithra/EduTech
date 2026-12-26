create table if not exists public.student_notification_preferences (
  user_id text primary key references public.profiles(id) on delete cascade,
  live_class_enabled boolean not null default true,
  assessment_upcoming_enabled boolean not null default true,
  assignment_deadline_enabled boolean not null default true,
  assessment_results_enabled boolean not null default true,
  assignment_evaluation_enabled boolean not null default true,
  instructor_announcements_enabled boolean not null default true,
  class_reminder_hours integer not null default 24 check (class_reminder_hours between 1 and 168),
  assessment_reminder_hours integer not null default 24 check (assessment_reminder_hours between 1 and 168),
  assignment_reminder_hours integer not null default 24 check (assignment_reminder_hours between 1 and 168),
  updated_at timestamptz not null default now()
);

create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  student_id text not null references public.profiles(id) on delete cascade,
  type text not null check (type in (
    'live_class',
    'assessment_upcoming',
    'assignment_deadline',
    'assessment_result',
    'assignment_evaluation',
    'announcement'
  )),
  title text not null,
  message text not null,
  entity_type text,
  entity_id text,
  action_url text,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_id, dedupe_key)
);

create index if not exists student_notifications_student_created_idx
  on public.student_notifications (student_id, created_at desc);
create index if not exists student_notifications_student_unread_idx
  on public.student_notifications (student_id, created_at desc)
  where read_at is null;

grant select, insert, update on public.student_notification_preferences to authenticated;
alter table public.student_notification_preferences enable row level security;
drop policy if exists "Student notification preferences own policy" on public.student_notification_preferences;
create policy "Student notification preferences own policy"
  on public.student_notification_preferences for all to authenticated
  using (user_id = (select private.current_profile_id()))
  with check (user_id = (select private.current_profile_id()));

grant select on public.student_notifications to authenticated;
grant update (read_at) on public.student_notifications to authenticated;
alter table public.student_notifications enable row level security;
drop policy if exists "Students read own notifications" on public.student_notifications;
create policy "Students read own notifications"
  on public.student_notifications for select to authenticated
  using (student_id = (select private.current_profile_id()));
drop policy if exists "Students update own notifications" on public.student_notifications;
create policy "Students update own notifications"
  on public.student_notifications for update to authenticated
  using (student_id = (select private.current_profile_id()))
  with check (student_id = (select private.current_profile_id()));

create or replace function private.emit_student_notification(
  p_student_id text,
  p_type text,
  p_title text,
  p_message text,
  p_entity_type text,
  p_entity_id text,
  p_action_url text,
  p_dedupe_key text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean := true;
begin
  select case p_type
    when 'live_class' then coalesce((select live_class_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    when 'assessment_upcoming' then coalesce((select assessment_upcoming_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    when 'assignment_deadline' then coalesce((select assignment_deadline_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    when 'assessment_result' then coalesce((select assessment_results_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    when 'assignment_evaluation' then coalesce((select assignment_evaluation_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    when 'announcement' then coalesce((select instructor_announcements_enabled from public.student_notification_preferences where user_id = p_student_id), true)
    else false
  end into v_enabled;

  if not v_enabled then
    return;
  end if;

  insert into public.student_notifications (
    student_id, type, title, message, entity_type, entity_id, action_url, dedupe_key
  ) values (
    p_student_id, p_type, p_title, p_message, p_entity_type, p_entity_id, p_action_url, p_dedupe_key
  )
  on conflict (student_id, dedupe_key) do nothing;
end;
$$;

create or replace function private.notify_class_session_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student record;
  v_title text;
  v_message text;
  v_key text;
begin
  if tg_op = 'UPDATE'
    and new.title is not distinct from old.title
    and new.scheduled_date is not distinct from old.scheduled_date
    and new.scheduled_time is not distinct from old.scheduled_time
    and new.status is not distinct from old.status
    and new.meet_url is not distinct from old.meet_url then
    return new;
  end if;

  if new.status not in ('SCHEDULED', 'LIVE') then
    return new;
  end if;

  v_title := case when new.status = 'LIVE' then 'Class is live: ' else 'Upcoming class: ' end || new.title;
  v_message := case
    when new.status = 'LIVE' then 'Your class is live now.'
    else 'Scheduled for ' || new.scheduled_date::text || ' at ' || new.scheduled_time || '.'
  end;
  v_key := 'class:' || new.id || ':' || new.status || ':' || new.scheduled_date::text || ':' || new.scheduled_time || ':' || md5(new.title);

  for v_student in
    select be.student_id
    from public.batch_enrollments be
    where be.batch_id = new.batch_id
  loop
    perform private.emit_student_notification(
      v_student.student_id,
      'live_class',
      v_title,
      v_message,
      'class_session',
      new.id,
      new.meet_url,
      v_key
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists student_notifications_class_session on public.class_sessions;
create trigger student_notifications_class_session
  after insert or update on public.class_sessions
  for each row execute function private.notify_class_session_students();

create or replace function private.notify_assessment_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id text;
  v_batch_id text;
  v_key text;
begin
  if tg_op = 'UPDATE'
    and new.title is not distinct from old.title
    and new.start_time is not distinct from old.start_time
    and new.end_time is not distinct from old.end_time
    and new.status is not distinct from old.status
    and new.batch_ids is not distinct from old.batch_ids then
    return new;
  end if;

  if new.status in ('COMPLETED', 'EXPIRED') then
    return new;
  end if;

  v_key := 'assessment:' || new.id || ':' || new.status || ':' || new.start_time::text || ':' || new.end_time::text;
  foreach v_batch_id in array new.batch_ids loop
    for v_student_id in
      select be.student_id
      from public.batch_enrollments be
      where be.batch_id = v_batch_id
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assessment_upcoming',
        case when new.status = 'IN_PROGRESS' then 'Assessment available: ' else 'Upcoming assessment: ' end || new.title,
        case when new.status = 'IN_PROGRESS'
          then 'This assessment is open until ' || new.end_time::text || '.'
          else 'Opens ' || new.start_time::text || ' and closes ' || new.end_time::text || '.'
        end,
        'assessment',
        new.id,
        '/student/assessments?assessmentId=' || new.id,
        v_key
      );
    end loop;
  end loop;
  return new;
end;
$$;

drop trigger if exists student_notifications_assessment on public.assessments;
create trigger student_notifications_assessment
  after insert or update on public.assessments
  for each row execute function private.notify_assessment_students();

create or replace function private.notify_assignment_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id text;
  v_key text;
begin
  if tg_op = 'UPDATE'
    and new.title is not distinct from old.title
    and new.due_date is not distinct from old.due_date
    and new.status is not distinct from old.status
    and new.batch_id is not distinct from old.batch_id then
    return new;
  end if;

  if new.status <> 'ACTIVE' then
    return new;
  end if;

  v_key := 'assignment:' || new.id || ':' || new.status || ':' || new.due_date::text;
  for v_student_id in
    select be.student_id
    from public.batch_enrollments be
    where be.batch_id = new.batch_id
  loop
    perform private.emit_student_notification(
      v_student_id,
      'assignment_deadline',
      'Assignment deadline: ' || new.title,
      'Due ' || new.due_date::text || '.',
      'assignment',
      new.id,
      '/student/assignments?assignmentId=' || new.id,
      v_key
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists student_notifications_assignment on public.assignments;
create trigger student_notifications_assignment
  after insert or update on public.assignments
  for each row execute function private.notify_assignment_students();

create or replace function private.notify_assessment_result()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assessment_title text;
  v_question_title text;
  v_key text;
begin
  if new.assessment_id is null or new.status = 'PENDING' then
    return new;
  end if;

  select a.title, q.title
    into v_assessment_title, v_question_title
  from public.questions q
  left join public.assessments a on a.id = new.assessment_id
  where q.id = new.question_id;

  v_key := 'assessment-result:' || new.id || ':' || md5(
    concat_ws('|', new.status, new.score::text, new.max_score::text, new.manual_marks::text, new.evaluated_at::text)
  );
  perform private.emit_student_notification(
    new.student_id,
    'assessment_result',
    'Assessment result: ' || coalesce(v_assessment_title, 'Coding assessment'),
    coalesce(v_question_title, 'Question') || ': ' || new.score::text || '/' || new.max_score::text || ' (' || new.status || ').',
    'submission',
    new.id,
    '/student/submissions/' || new.id,
    v_key
  );
  return new;
end;
$$;

drop trigger if exists student_notifications_assessment_result on public.submissions;
create trigger student_notifications_assessment_result
  after insert or update of status, score, max_score, manual_marks, evaluated_at on public.submissions
  for each row execute function private.notify_assessment_result();

create or replace function private.notify_assignment_evaluation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment_title text;
  v_key text;
begin
  if new.status <> 'GRADED' and new.grade is null and new.evaluated_at is null then
    return new;
  end if;

  if tg_op = 'UPDATE'
    and new.status is not distinct from old.status
    and new.grade is not distinct from old.grade
    and new.feedback is not distinct from old.feedback
    and new.evaluated_at is not distinct from old.evaluated_at then
    return new;
  end if;

  select a.title into v_assignment_title
  from public.assignments a
  where a.id = new.assignment_id;

  v_key := 'assignment-evaluation:' || new.id || ':' || md5(
    concat_ws('|', new.status, new.grade::text, new.feedback, new.evaluated_at::text)
  );
  perform private.emit_student_notification(
    new.student_id,
    'assignment_evaluation',
    'Assignment evaluated: ' || coalesce(v_assignment_title, 'Assignment'),
    case
      when new.grade is not null then 'Grade: ' || new.grade::text || '/' || new.max_grade::text || coalesce('. ' || new.feedback, '.')
      else coalesce(new.feedback, 'Your instructor updated your assignment evaluation.')
    end,
    'assignment',
    new.assignment_id,
    '/student/assignments?assignmentId=' || new.assignment_id,
    v_key
  );
  return new;
end;
$$;

drop trigger if exists student_notifications_assignment_evaluation on public.assignment_submissions;
create trigger student_notifications_assignment_evaluation
  after insert or update of status, grade, feedback, evaluated_at on public.assignment_submissions
  for each row execute function private.notify_assignment_evaluation();

create or replace function private.notify_announcement_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id text;
  v_key text;
begin
  if tg_op = 'UPDATE'
    and new.title is not distinct from old.title
    and new.message is not distinct from old.message
    and new.publish_at is not distinct from old.publish_at
    and new.status is not distinct from old.status
    and new.batch_ids is not distinct from old.batch_ids then
    return new;
  end if;
  if new.status <> 'PUBLISHED' or new.publish_at > now() then
    return new;
  end if;

  v_key := 'announcement:' || new.id || ':' || md5(concat_ws('|', new.title, new.message, new.publish_at::text));
  for v_student_id in
    select distinct be.student_id
    from public.batch_enrollments be
    where be.batch_id = any(new.batch_ids)
  loop
    perform private.emit_student_notification(
      v_student_id,
      'announcement',
      new.title,
      new.message,
      'announcement',
      new.id,
      null,
      v_key
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists student_notifications_announcement on public.announcements;
create trigger student_notifications_announcement
  after insert or update on public.announcements
  for each row execute function private.notify_announcement_students();

create or replace function public.sync_student_notification_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id text := (select private.current_profile_id());
  v_preferences public.student_notification_preferences%rowtype;
  v_record record;
begin
  if v_student_id is null then
    raise exception 'Sign in with your student account to load notifications.';
  end if;

  select * into v_preferences
  from public.student_notification_preferences
  where user_id = v_student_id;

  if coalesce(v_preferences.assessment_upcoming_enabled, true) then
    for v_record in
      select a.id, a.title, a.status, a.start_time, a.end_time
      from public.assessments a
      join public.batch_enrollments be on be.batch_id = any(a.batch_ids)
      where be.student_id = v_student_id
        and a.status not in ('COMPLETED', 'EXPIRED')
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assessment_upcoming',
        case when v_record.status = 'IN_PROGRESS' then 'Assessment available: ' else 'Upcoming assessment: ' end || v_record.title,
        case when v_record.status = 'IN_PROGRESS'
          then 'This assessment is open until ' || v_record.end_time::text || '.'
          else 'Opens ' || v_record.start_time::text || ' and closes ' || v_record.end_time::text || '.'
        end,
        'assessment',
        v_record.id,
        '/student/assessments?assessmentId=' || v_record.id,
        'assessment:' || v_record.id || ':' || v_record.status || ':' || v_record.start_time::text || ':' || v_record.end_time::text
      );
    end loop;
  end if;

  if coalesce(v_preferences.assignment_deadline_enabled, true) then
    for v_record in
      select a.id, a.title, a.due_date
      from public.assignments a
      join public.batch_enrollments be on be.batch_id = a.batch_id
      where be.student_id = v_student_id and a.status = 'ACTIVE'
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assignment_deadline',
        'Assignment deadline: ' || v_record.title,
        'Due ' || v_record.due_date::text || '.',
        'assignment',
        v_record.id,
        '/student/assignments?assignmentId=' || v_record.id,
        'assignment:' || v_record.id || ':ACTIVE:' || v_record.due_date::text
      );
    end loop;
  end if;

  if coalesce(v_preferences.live_class_enabled, true) then
    for v_record in
      select cs.id, cs.title, cs.batch_id, cs.scheduled_date, cs.scheduled_time, cs.status, cs.meet_url
      from public.class_sessions cs
      join public.batch_enrollments be on be.batch_id = cs.batch_id
      where be.student_id = v_student_id and cs.status in ('SCHEDULED', 'LIVE')
    loop
      perform private.emit_student_notification(
        v_student_id,
        'live_class',
        case when v_record.status = 'LIVE' then 'Class is live: ' else 'Upcoming class: ' end || v_record.title,
        case when v_record.status = 'LIVE' then 'Your class is live now.'
          else 'Scheduled for ' || v_record.scheduled_date::text || ' at ' || v_record.scheduled_time || '.' end,
        'class_session',
        v_record.id,
        v_record.meet_url,
        'class:' || v_record.id || ':' || v_record.status || ':' || v_record.scheduled_date::text || ':' || v_record.scheduled_time || ':' || md5(v_record.title)
      );
    end loop;
  end if;

  if coalesce(v_preferences.assessment_results_enabled, true) then
    for v_record in
      select s.*, a.title as assessment_title, q.title as question_title
      from public.submissions s
      left join public.assessments a on a.id = s.assessment_id
      left join public.questions q on q.id = s.question_id
      where s.student_id = v_student_id
        and s.assessment_id is not null
        and s.status <> 'PENDING'
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assessment_result',
        'Assessment result: ' || coalesce(v_record.assessment_title, 'Coding assessment'),
        coalesce(v_record.question_title, 'Question') || ': ' || v_record.score::text || '/' || v_record.max_score::text || ' (' || v_record.status || ').',
        'submission',
        v_record.id,
        '/student/submissions/' || v_record.id,
        'assessment-result:' || v_record.id || ':' || md5(
          concat_ws('|', v_record.status, v_record.score::text, v_record.max_score::text, v_record.manual_marks::text, v_record.evaluated_at::text)
        )
      );
    end loop;
  end if;

  if coalesce(v_preferences.assignment_evaluation_enabled, true) then
    for v_record in
      select s.*, a.title as assignment_title
      from public.assignment_submissions s
      join public.assignments a on a.id = s.assignment_id
      where s.student_id = v_student_id
        and (s.status = 'GRADED' or s.grade is not null or s.evaluated_at is not null)
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assignment_evaluation',
        'Assignment evaluated: ' || coalesce(v_record.assignment_title, 'Assignment'),
        case
          when v_record.grade is not null then 'Grade: ' || v_record.grade::text || '/' || v_record.max_grade::text || coalesce('. ' || v_record.feedback, '.')
          else coalesce(v_record.feedback, 'Your instructor updated your assignment evaluation.')
        end,
        'assignment',
        v_record.assignment_id,
        '/student/assignments?assignmentId=' || v_record.assignment_id,
        'assignment-evaluation:' || v_record.id || ':' || md5(
          concat_ws('|', v_record.status, v_record.grade::text, v_record.feedback, v_record.evaluated_at::text)
        )
      );
    end loop;
  end if;

  if coalesce(v_preferences.assignment_deadline_enabled, true) then
    for v_record in
      select a.id, a.title, a.due_date
      from public.assignments a
      join public.batch_enrollments be on be.batch_id = a.batch_id
      where be.student_id = v_student_id
        and a.status = 'ACTIVE'
        and a.due_date > now()
        and a.due_date <= now() + make_interval(hours => coalesce(v_preferences.assignment_reminder_hours, 24))
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assignment_deadline',
        'Assignment due soon: ' || v_record.title,
        'Due ' || v_record.due_date::text || '.',
        'assignment',
        v_record.id,
        '/student/assignments?assignmentId=' || v_record.id,
        'assignment-due-soon:' || v_record.id || ':' || v_record.due_date::text
      );
    end loop;
  end if;

  if coalesce(v_preferences.assessment_upcoming_enabled, true) then
    for v_record in
      select a.id, a.title, a.start_time, a.end_time
      from public.assessments a
      join public.batch_enrollments be on be.batch_id = any(a.batch_ids)
      where be.student_id = v_student_id
        and a.status not in ('COMPLETED', 'EXPIRED')
        and a.start_time > now()
        and a.start_time <= now() + make_interval(hours => coalesce(v_preferences.assessment_reminder_hours, 24))
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assessment_upcoming',
        'Assessment starting soon: ' || v_record.title,
        'Opens ' || v_record.start_time::text || '.',
        'assessment',
        v_record.id,
        '/student/assessments?assessmentId=' || v_record.id,
        'assessment-starting-soon:' || v_record.id || ':' || v_record.start_time::text
      );
    end loop;
  end if;

  if coalesce(v_preferences.live_class_enabled, true) then
    for v_record in
      select cs.id, cs.title, cs.batch_id, cs.scheduled_date, cs.scheduled_time, cs.meet_url
      from public.class_sessions cs
      join public.batch_enrollments be on be.batch_id = cs.batch_id
      where be.student_id = v_student_id
        and cs.status = 'SCHEDULED'
        and cs.scheduled_date between current_date and current_date + coalesce(floor(v_preferences.class_reminder_hours / 24.0)::integer, 1)
    loop
      perform private.emit_student_notification(
        v_student_id,
        'live_class',
        'Class starting soon: ' || v_record.title,
        'Scheduled for ' || v_record.scheduled_date::text || ' at ' || v_record.scheduled_time || '.',
        'class_session',
        v_record.id,
        v_record.meet_url,
        'class-starting-soon:' || v_record.id || ':' || v_record.scheduled_date::text || ':' || v_record.scheduled_time
      );
    end loop;
  end if;

  for v_record in
    select a.id, a.title, a.message, a.publish_at
    from public.announcements a
    join public.batch_enrollments be on be.batch_id = any(a.batch_ids)
    where be.student_id = v_student_id
      and a.status in ('PUBLISHED', 'SCHEDULED')
      and a.publish_at <= now()
  loop
    perform private.emit_student_notification(
      v_student_id,
      'announcement',
      v_record.title,
      v_record.message,
      'announcement',
      v_record.id,
      null,
      'announcement:' || v_record.id || ':' || md5(concat_ws('|', v_record.title, v_record.message, v_record.publish_at::text))
    );
  end loop;
end;
$$;

revoke all on function private.emit_student_notification(text, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function private.notify_class_session_students() from public, anon, authenticated;
revoke all on function private.notify_assessment_students() from public, anon, authenticated;
revoke all on function private.notify_assignment_students() from public, anon, authenticated;
revoke all on function private.notify_assessment_result() from public, anon, authenticated;
revoke all on function private.notify_assignment_evaluation() from public, anon, authenticated;
revoke all on function private.notify_announcement_students() from public, anon, authenticated;
revoke all on function public.sync_student_notification_reminders() from public, anon;
grant execute on function public.sync_student_notification_reminders() to authenticated;

do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'student_notifications'
    ) then
    alter publication supabase_realtime add table public.student_notifications;
  end if;
end;
$$;

do $$
declare
  v_record record;
  v_student_id text;
begin
  for v_record in
    select * from public.announcements
    where status = 'PUBLISHED' and publish_at <= now()
  loop
    for v_student_id in
      select distinct be.student_id
      from public.batch_enrollments be
      where be.batch_id = any(v_record.batch_ids)
    loop
      perform private.emit_student_notification(
        v_student_id, 'announcement', v_record.title, v_record.message,
        'announcement', v_record.id, null,
        'announcement:' || v_record.id || ':' || md5(concat_ws('|', v_record.title, v_record.message, v_record.publish_at::text))
      );
    end loop;
  end loop;

  for v_record in
    select a.* from public.assessments a
    where a.status not in ('COMPLETED', 'EXPIRED')
  loop
    for v_student_id in
      select distinct be.student_id
      from public.batch_enrollments be
      where be.batch_id = any(v_record.batch_ids)
    loop
      perform private.emit_student_notification(
        v_student_id,
        'assessment_upcoming',
        case when v_record.status = 'IN_PROGRESS' then 'Assessment available: ' else 'Upcoming assessment: ' end || v_record.title,
        case when v_record.status = 'IN_PROGRESS'
          then 'This assessment is open until ' || v_record.end_time::text || '.'
          else 'Opens ' || v_record.start_time::text || ' and closes ' || v_record.end_time::text || '.'
        end,
        'assessment', v_record.id, '/student/assessments?assessmentId=' || v_record.id,
        'assessment:' || v_record.id || ':' || v_record.status || ':' || v_record.start_time::text || ':' || v_record.end_time::text
      );
    end loop;
  end loop;

  for v_record in
    select a.* from public.assignments a where a.status = 'ACTIVE'
  loop
    for v_student_id in
      select be.student_id from public.batch_enrollments be where be.batch_id = v_record.batch_id
    loop
      perform private.emit_student_notification(
        v_student_id, 'assignment_deadline', 'Assignment deadline: ' || v_record.title,
        'Due ' || v_record.due_date::text || '.',
        'assignment', v_record.id, '/student/assignments?assignmentId=' || v_record.id,
        'assignment:' || v_record.id || ':' || v_record.status || ':' || v_record.due_date::text
      );
    end loop;
  end loop;

  for v_record in
    select cs.* from public.class_sessions cs where cs.status in ('SCHEDULED', 'LIVE')
  loop
    for v_student_id in
      select be.student_id from public.batch_enrollments be where be.batch_id = v_record.batch_id
    loop
      perform private.emit_student_notification(
        v_student_id,
        'live_class',
        case when v_record.status = 'LIVE' then 'Class is live: ' else 'Upcoming class: ' end || v_record.title,
        case when v_record.status = 'LIVE' then 'Your class is live now.'
          else 'Scheduled for ' || v_record.scheduled_date::text || ' at ' || v_record.scheduled_time || '.' end,
        'class_session', v_record.id, v_record.meet_url,
        'class:' || v_record.id || ':' || v_record.status || ':' || v_record.scheduled_date::text || ':' || v_record.scheduled_time || ':' || md5(v_record.title)
      );
    end loop;
  end loop;

  for v_record in
    select s.*, a.title as assessment_title, q.title as question_title
    from public.submissions s
    left join public.assessments a on a.id = s.assessment_id
    left join public.questions q on q.id = s.question_id
    where s.assessment_id is not null and s.status <> 'PENDING'
  loop
    perform private.emit_student_notification(
      v_record.student_id,
      'assessment_result',
      'Assessment result: ' || coalesce(v_record.assessment_title, 'Coding assessment'),
      coalesce(v_record.question_title, 'Question') || ': ' || v_record.score::text || '/' || v_record.max_score::text || ' (' || v_record.status || ').',
      'submission',
      v_record.id,
      '/student/submissions/' || v_record.id,
      'assessment-result:' || v_record.id || ':' || md5(
        concat_ws('|', v_record.status, v_record.score::text, v_record.max_score::text, v_record.manual_marks::text, v_record.evaluated_at::text)
      )
    );
  end loop;

  for v_record in
    select s.*, a.title as assignment_title
    from public.assignment_submissions s
    join public.assignments a on a.id = s.assignment_id
    where s.status = 'GRADED' or s.grade is not null or s.evaluated_at is not null
  loop
    perform private.emit_student_notification(
      v_record.student_id,
      'assignment_evaluation',
      'Assignment evaluated: ' || coalesce(v_record.assignment_title, 'Assignment'),
      case
        when v_record.grade is not null then 'Grade: ' || v_record.grade::text || '/' || v_record.max_grade::text || coalesce('. ' || v_record.feedback, '.')
        else coalesce(v_record.feedback, 'Your instructor updated your assignment evaluation.')
      end,
      'assignment',
      v_record.assignment_id,
      '/student/assignments?assignmentId=' || v_record.assignment_id,
      'assignment-evaluation:' || v_record.id || ':' || md5(
        concat_ws('|', v_record.status, v_record.grade::text, v_record.feedback, v_record.evaluated_at::text)
      )
    );
  end loop;
end;
$$;
