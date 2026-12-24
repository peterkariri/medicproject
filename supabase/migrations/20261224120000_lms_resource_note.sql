-- A short note on each learning resource ("watch up to 12:00", "read pages
-- 3-7 before your session"), shown with it to admins, PFs, mentors and SYPs.
alter table lms_resources add column if not exists note text not null default '';
