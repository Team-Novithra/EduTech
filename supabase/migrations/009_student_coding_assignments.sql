-- Add coding-language metadata for student assignment workspaces.
-- The existing instructor UI remains unchanged and receives the default language set.

alter table public.assignments
  add column if not exists allowed_languages text[] not null
    default array['javascript', 'typescript', 'python', 'cpp', 'java']::text[];

alter table public.assignment_submissions
  add column if not exists language text;
