-- Add email delivery preferences to the student's notification settings.
-- Email delivery itself requires an email provider and worker/Edge Function.

alter table public.student_notification_preferences
  add column if not exists email_notifications_enabled boolean not null default false,
  add column if not exists email_class_alerts_enabled boolean not null default true,
  add column if not exists email_assessment_alerts_enabled boolean not null default true,
  add column if not exists email_assignment_alerts_enabled boolean not null default true,
  add column if not exists email_results_enabled boolean not null default true,
  add column if not exists email_announcements_enabled boolean not null default true;
