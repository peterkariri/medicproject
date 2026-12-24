-- Learning modules: two tracks, General and WMW, that admins build and every
-- SYP works through, shown under Career Roadmap.
--
--   lms_modules    one stage of a track, in `position` order. An SYP sees the
--                  track of the form they came through (people.category)
--   lms_resources  a PDF (kept in the private `lms-files` storage bucket) or a
--                  link to a video or page elsewhere — videos are never stored
--   lms_progress   one mentee's progress through one module
--
-- Only adds tables and a bucket; nothing existing is changed. Like every other
-- table, RLS is on with no policies: the app connects with the secret key and
-- checks access itself (src/lib/lms.ts), and the bucket is private, so files
-- are only ever served through /api/lms/resources/[id]/file after that check.

create table if not exists lms_modules (
  id            text primary key,
  track         text not null check (track in ('general', 'wmw')),
  title         text not null,
  description   text not null default '',
  position      integer not null default 0,
  "createdBy"   text,
  "createdAt"   timestamptz not null default now(),
  "updatedAt"   timestamptz not null default now()
);
create index if not exists lms_modules_track_idx on lms_modules (track, position);

create table if not exists lms_resources (
  id          text primary key,
  "moduleId"  text not null references lms_modules(id) on delete cascade,
  kind        text not null check (kind in ('pdf', 'link')),
  title       text not null,
  url         text,
  "filePath"  text,
  "fileName"  text,
  "fileSize"  integer,
  position    integer not null default 0,
  "createdAt" timestamptz not null default now(),
  check ((kind = 'link' and url is not null) or (kind = 'pdf' and "filePath" is not null))
);
create index if not exists lms_resources_module_idx on lms_resources ("moduleId", position);

create table if not exists lms_progress (
  id                      text primary key,
  "moduleId"              text not null references lms_modules(id) on delete cascade,
  "menteeId"              text not null references people(id) on delete cascade,
  "completedResourceIds"  jsonb not null default '[]',
  "completedAt"           timestamptz,
  "completedBy"           text,
  "unlockedAt"            timestamptz,
  "unlockedBy"            text,
  "updatedAt"             timestamptz not null default now()
);
create unique index if not exists lms_progress_module_mentee_idx on lms_progress ("moduleId", "menteeId");

alter table lms_modules   enable row level security;
alter table lms_resources enable row level security;
alter table lms_progress  enable row level security;

-- Private bucket for the PDFs. 15 MB per file, PDFs only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lms-files', 'lms-files', false, 15728640, array['application/pdf'])
on conflict (id) do nothing;
